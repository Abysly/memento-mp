import os
import sys
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from app.services.exif_service import exif_service
from PIL import Image

def test_exif():
    print("Testing EXIF extraction service...")
    
    # Create a synthetic test image with EXIF metadata
    import io
    from PIL.ExifTags import Base
    
    im = Image.new("RGB", (100, 100), color="blue")
    exif = im.getexif()
    # Tag 306: DateTime '1994:10:14 15:30:00'
    exif[306] = "1994:10:14 15:30:00"
    # Tag 271: Make, Tag 272: Model
    exif[271] = "Canon"
    exif[272] = "EOS Rebel"
    
    buf = io.BytesIO()
    im.save(buf, format="JPEG", exif=exif)
    buf.seek(0)
    
    res = exif_service.extract_exif_metadata(buf.read())
    print("Synthetic Image EXIF Result:")
    print(f" - Has EXIF: {res['has_exif']}")
    print(f" - Date Occurred: {res['date_occurred']}")
    print(f" - Year: {res['year']}")
    print(f" - Era: {res['era']}")
    print(f" - Camera: {res['camera_model']}")
    
    assert res['has_exif'] == True
    assert res['year'] == 1994
    assert res['era'] == "Family Years"
    assert "October 14, 1994" in res['date_occurred']
    print("All assertions passed successfully!")

if __name__ == "__main__":
    test_exif()
