import os
import time
import base64
import tempfile
import json
from flask import Flask, request, jsonify
from flask_cors import CORS
import numpy as np
from PIL import Image
import io

app = Flask(__name__)
CORS(app)

def analyze_image(img_array):
    from deepface import DeepFace
    start_time = time.time()
    
    try:
        results = DeepFace.analyze(
            img_array,
            actions=['emotion'],
            enforce_detection=True,
            detector_backend='opencv'
        )
        
        processing_time_ms = (time.time() - start_time) * 1000
        
        if not isinstance(results, list):
            results = [results]
        
        faces = []
        for face in results:
            emotions = face.get('emotion', {})
            dominant_emotion = face.get('dominant_emotion', '')
            region = face.get('region', {})
            
            face_result = {
                'dominant_emotion': dominant_emotion,
                'emotion_scores': {
                    'angry': float(emotions.get('angry', 0)),
                    'disgust': float(emotions.get('disgust', 0)),
                    'fear': float(emotions.get('fear', 0)),
                    'happy': float(emotions.get('happy', 0)),
                    'sad': float(emotions.get('sad', 0)),
                    'surprise': float(emotions.get('surprise', 0)),
                    'neutral': float(emotions.get('neutral', 0)),
                },
                'region': {
                    'x': int(region.get('x', 0)),
                    'y': int(region.get('y', 0)),
                    'w': int(region.get('w', 0)),
                    'h': int(region.get('h', 0)),
                },
                'confidence': float(emotions.get(dominant_emotion, 0)),
            }
            faces.append(face_result)
        
        return {
            'faces': faces,
            'face_count': len(faces),
            'processing_time_ms': processing_time_ms,
        }, 200
        
    except ValueError as e:
        err_msg = str(e)
        if 'Face could not be detected' in err_msg or 'No face' in err_msg.lower():
            return {'error': 'no_face', 'message': 'No face detected in the image. Please provide a clear image with a visible face.'}, 400
        return {'error': 'detection_failed', 'message': err_msg}, 400
    except Exception as e:
        return {'error': 'processing_error', 'message': str(e)}, 500


@app.route('/healthz', methods=['GET'])
def health():
    return jsonify({'status': 'ok'}), 200


@app.route('/detect', methods=['POST'])
def detect_from_file():
    if 'image' not in request.files:
        return jsonify({'error': 'missing_file', 'message': 'No image file provided'}), 400
    
    file = request.files['image']
    if file.filename == '':
        return jsonify({'error': 'empty_file', 'message': 'No file selected'}), 400
    
    try:
        img_bytes = file.read()
        img = Image.open(io.BytesIO(img_bytes)).convert('RGB')
        img_array = np.array(img)
        
        result, status_code = analyze_image(img_array)
        return jsonify(result), status_code
    except Exception as e:
        return jsonify({'error': 'invalid_image', 'message': f'Could not process image: {str(e)}'}), 400


@app.route('/detect-base64', methods=['POST'])
def detect_from_base64():
    data = request.get_json()
    if not data or 'image' not in data:
        return jsonify({'error': 'missing_data', 'message': 'No image data provided'}), 400
    
    image_data = data['image']
    
    if ',' in image_data:
        image_data = image_data.split(',', 1)[1]
    
    try:
        img_bytes = base64.b64decode(image_data)
        img = Image.open(io.BytesIO(img_bytes)).convert('RGB')
        img_array = np.array(img)
        
        result, status_code = analyze_image(img_array)
        return jsonify(result), status_code
    except Exception as e:
        return jsonify({'error': 'invalid_image', 'message': f'Could not decode image: {str(e)}'}), 400


if __name__ == '__main__':
    port = int(os.environ.get('DEEPFACE_PORT', 5001))
    print(f"Starting DeepFace service on port {port}")
    app.run(host='0.0.0.0', port=port, debug=False)
