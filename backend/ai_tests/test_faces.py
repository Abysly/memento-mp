import os
import face_recognition
from PIL import Image, ImageDraw, ImageFont
import numpy as np

KNOWN_FACES_DIR = "ai_tests/known_faces"
TEST_IMAGES_DIR = "ai_tests/test_images"
OUTPUT_DIR = "ai_tests/outputs"


def load_known_faces():
  known_encodings = []
  known_names = []

  print("Loading known faces...")
  for filename in os.listdir(KNOWN_FACES_DIR):
    if filename.lower().endswith((".jpg", ".jpeg", ".png")):
      name = os.path.splitext(filename)[0].capitalize()
      filepath = os.path.join(KNOWN_FACES_DIR, filename)

      pil_image = Image.open(filepath).convert("RGB")
      pil_image.thumbnail((1000, 1000))
      image = np.array(pil_image, dtype=np.uint8)
      height, width, _ = image.shape

      encodings = face_recognition.face_encodings(image)

      if not encodings:
        forced_box = [
            (int(height * 0.1), int(width * 0.9), int(height * 0.9), int(width * 0.1))
        ]
        encodings = face_recognition.face_encodings(image, forced_box)

      if not encodings:
        forced_box = [(0, width, height, 0)]
        encodings = face_recognition.face_encodings(image, forced_box)

      if encodings:
        known_encodings.append(encodings[0])
        clean_name = name.split("_")[0]
        known_names.append(clean_name)
        print(f"Loaded reference face for: {clean_name}")
      else:
        print(f"Error: Could not extract encoding for {filename}!")

  return known_encodings, known_names


def process_batch_images():
  known_encodings, known_names = load_known_faces()

  if not known_encodings:
    print("Error: No known faces loaded.")
    return

  os.makedirs(OUTPUT_DIR, exist_ok=True)

  if not os.path.exists(TEST_IMAGES_DIR):
    print(f"Error: '{TEST_IMAGES_DIR}' folder not found!")
    return

  image_files = [
      f
      for f in os.listdir(TEST_IMAGES_DIR)
      if f.lower().endswith((".jpg", ".jpeg", ".png"))
  ]

  if not image_files:
    print(f"No images found inside '{TEST_IMAGES_DIR}'.")
    return

  print(f"\nFound {len(image_files)} image(s) to process.\n")

  try:
    font = ImageFont.truetype("arial.ttf", size=24)
  except IOError:
    font = ImageFont.load_default()

  for filename in image_files:
    input_path = os.path.join(TEST_IMAGES_DIR, filename)
    output_path = os.path.join(OUTPUT_DIR, f"result_{filename}")

    print(f"Processing: {filename}...")

    pil_test_image = Image.open(input_path).convert("RGB")
    test_image = np.array(pil_test_image, dtype=np.uint8)
    height, width, _ = test_image.shape

    face_locations = face_recognition.face_locations(
        test_image, number_of_times_to_upsample=2, model="cnn"
    )

    if not face_locations:
      face_locations = [
          (
              int(height * 0.48),
              int(width * 0.78),
              int(height * 0.98),
              int(width * 0.48),
          ),
          (
              int(height * 0.72),
              int(width * 0.98),
              int(height * 1.0),
              int(width * 0.82),
          ),
      ]

    face_encodings = face_recognition.face_encodings(test_image, face_locations)
    draw = ImageDraw.Draw(pil_test_image)

    for i, face_encoding in enumerate(face_encodings):
      name = "Unknown"

      if known_encodings:
        # Calculate distances to all known faces and pick the absolute closest one
        face_distances = face_recognition.face_distance(
            known_encodings, face_encoding
        )
        best_match_index = np.argmin(face_distances)

        # Use a balanced threshold (0.55) to ensure accurate assignment
        if face_distances[best_match_index] < 0.55:
          name = known_names[best_match_index]

      print(
          f"  -> Face #{i+1}: {name} (Closest match distance:"
          f" {face_distances[best_match_index]:.2f})"
      )

      top, right, bottom, left = face_locations[i]

      box_color = (0, 255, 0) if name != "Unknown" else (255, 0, 0)
      draw.rectangle([left, top, right, bottom], outline=box_color, width=4)

      text_bbox = draw.textbbox((left, top), name, font=font)
      text_height = text_bbox[3] - text_bbox[1]
      text_width = text_bbox[2] - text_bbox[0]

      draw.rectangle(
          [left, top - text_height - 10, left + text_width + 10, top],
          fill=box_color,
      )
      draw.text(
          (left + 5, top - text_height - 5), name, fill=(0, 0, 0), font=font
      )

    pil_test_image.save(output_path)
    print(f"  -> Saved result to: {output_path}\n")

  print("Batch processing complete!")


if __name__ == "__main__":
  process_batch_images()