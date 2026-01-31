import requests
import sys
with open('test_upload.jpg','wb') as f:
    f.write(b'dummy-file-bytes')
files = {'image': ('test_upload.jpg', open('test_upload.jpg', 'rb'), 'image/jpeg')}
try:
    r = requests.post('http://127.0.0.1:5000/api/predict', files=files, timeout=10)
    print('STATUS', r.status_code)
    print('BODY', r.text)
except Exception as e:
    print('EXC', e)
    sys.exit(2)
