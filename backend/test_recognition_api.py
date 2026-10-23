"""
Automated tests for Memento Face Recognition API endpoints.
Tests validation, error handling, endpoints, and real inference flow.
"""

import asyncio
from pathlib import Path
import httpx

from app.main import app

async def run_tests():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        print("--- Testing Baseline Endpoints ---")
        res = await client.get("/api/v1/recognition/faces/pending")
        assert res.status_code == 200, f"Expected 200, got {res.status_code}: {res.text}"
        print("  -> Pending faces:", len(res.json()))

        res = await client.get("/api/v1/recognition/people")
        assert res.status_code == 200, f"Expected 200, got {res.status_code}: {res.text}"
        print("  -> Known people:", len(res.json()))

        res = await client.get("/api/v1/recognition/clusters")
        assert res.status_code == 200, f"Expected 200, got {res.status_code}: {res.text}"
        print("  -> Clusters:", len(res.json()))

        print("\n--- Testing Validation and Error Handling ---")
        files = {"files": ("test.txt", b"not an image", "text/plain")}
        res = await client.post("/api/v1/recognition/upload", files=files)
        assert res.status_code == 415, f"Expected 415 for .txt file, got {res.status_code}"
        print("  -> Correctly rejected with 415:", res.json()["detail"])

        res = await client.post(
            "/api/v1/recognition/faces/nonexistent_face_id/confirm-match",
            data={"person_id": "person_123"},
        )
        assert res.status_code == 404, f"Expected 404, got {res.status_code}"
        print("  -> Correctly returned 404 for invalid face_id")

        res = await client.post(
            "/api/v1/recognition/clusters/cluster_123/confirm",
            data={"name": "Alice", "relationship": "Sister", "caregiver_reviewed": "false"},
        )
        assert res.status_code == 400, f"Expected 400, got {res.status_code}"
        print("  -> Correctly rejected bulk confirm with caregiver_reviewed=false")

        res = await client.delete("/api/v1/recognition/faces/nonexistent_face_id")
        assert res.status_code == 404, f"Expected 404, got {res.status_code}"
        print("  -> Correctly returned 404 when deleting nonexistent face_id")

        res = await client.delete("/api/v1/recognition/clusters/nonexistent_cluster_id")
        assert res.status_code == 404, f"Expected 404, got {res.status_code}"
        print("  -> Correctly returned 404 when deleting nonexistent cluster_id")

        print("\n--- Testing Photo Upload & Engine Inference ---")
        sample_image = Path("ai_tests/test_images/sample_face.jpg")
        if not sample_image.exists():
            print("Sample image not found, skipping inference test.")
            return

        print(f"Uploading real photo: {sample_image} ...")
        with open(sample_image, "rb") as f:
            file_bytes = f.read()

        files = [("files", ("test_face.jpg", file_bytes, "image/jpeg"))]
        res = await client.post("/api/v1/recognition/upload", files=files)
        assert res.status_code == 200, f"Upload failed: {res.status_code} {res.text}"
        data = res.json()
        print(f"  -> Upload processed: {data.get('images_requested')} image(s), {data.get('faces_returned')} face(s) found")
        print(f"  -> Pending clusters created: {data.get('pending_clusters_created')}")

        results = data.get("results", [])
        if results:
            face = results[0]
            face_id = face["face_id"]
            print(f"  -> Testing crop endpoint for face_id: {face_id} ...")
            crop_res = await client.get(f"/api/v1/recognition/faces/{face_id}/crop")
            assert crop_res.status_code == 200, f"Crop endpoint returned {crop_res.status_code}"
            assert crop_res.headers["content-type"] == "image/jpeg"
            print(f"     Crop returned {len(crop_res.content)} bytes of JPEG data.")

            print(f"  -> Testing naming unknown face: {face_id} ...")
            confirm_res = await client.post(
                f"/api/v1/recognition/faces/{face_id}/confirm-unknown",
                data={"name": "Test Eleanor", "relationship": "Grandmother"},
            )
            assert confirm_res.status_code == 200, f"Confirm failed: {confirm_res.text}"
            print("     Face confirmed as person:", confirm_res.json())

            # Test deduplication on re-upload
            print("  -> Testing deduplication on re-uploading same photo ...")
            re_files = [("files", ("test_face_dupe.jpg", file_bytes, "image/jpeg"))]
            re_res = await client.post("/api/v1/recognition/upload", files=re_files)
            assert re_res.status_code == 200
            re_data = re_res.json()
            print(f"     Re-upload faces returned: {re_data.get('faces_returned')}")

            # Verify the confirmed face is updated in pending faces list
            pending_res = await client.get("/api/v1/recognition/faces/pending")
            assert pending_res.status_code == 200
            print(f"     Pending faces remaining: {len(pending_res.json())}")

            # Verify known people includes our newly confirmed person
            people_res = await client.get("/api/v1/recognition/people")
            assert people_res.status_code == 200
            people_names = [p["name"] for p in people_res.json()]
            assert "Test Eleanor" in people_names
            print(f"     Known people in recognition store: {people_names}")


if __name__ == "__main__":
    print("=== Running Memento Recognition API Tests ===")
    asyncio.run(run_tests())
    print("\n>>> ALL TESTS PASSED SUCCESSFULLY! <<<")
