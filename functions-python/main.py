from firebase_functions import https_fn, options, firestore_fn
from firebase_admin import initialize_app

initialize_app()

# ── All heavy imports are deferred to avoid local timeout ─────────────────
_face_app = None

def _get_db():
    from firebase_admin import firestore
    return firestore.client()

def _get_face_app():
    global _face_app
    if _face_app is None:
        from insightface.app import FaceAnalysis
        app = FaceAnalysis(name="buffalo_sc", providers=["CPUExecutionProvider"])
        app.prepare(ctx_id=0, det_size=(640, 640))
        _face_app = app
    return _face_app

def _download_image(url: str):
    import numpy as np
    import cv2
    import requests as req_lib
    import time
    last_err = None
    for attempt in range(3):
        try:
            resp = req_lib.get(url, timeout=45)
            resp.raise_for_status()
            nparr = np.frombuffer(resp.content, np.uint8)
            return cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        except Exception as e:
            last_err = e
            if attempt < 2:
                time.sleep(1.5 * (attempt + 1))  # 1.5s, 3s back-off
    raise last_err

def _extract_faces(img) -> list:
    app = _get_face_app()
    faces = app.get(img)
    results = []
    for face in faces:
        emb = face.normed_embedding
        bbox = face.bbox.astype(int)
        x1, y1, x2, y2 = bbox
        results.append({
            "embedding": emb.tolist(),
            "box": {"x": int(x1), "y": int(y1), "w": int(x2 - x1), "h": int(y2 - y1)}
        })
    return results

def _dominant_color_score(img, box1: dict, box2: dict) -> float:
    """Compare dominant colors of two face regions. Returns 0-1 similarity.
    ponytail: simple RGB histogram comparison via PIL, upgrade to LAB colorspace if accuracy matters.
    """
    try:
        from PIL import Image as PILImage
        import io, cv2, numpy as np

        def get_dominant(img_bgr, box: dict):
            x, y, w, h = box["x"], box["y"], box["w"], box["h"]
            # Expand box downward to capture clothing (chest area below face)
            chest_y = y + h
            chest_h = int(h * 1.5)
            region = img_bgr[chest_y:chest_y + chest_h, x:x + w]
            if region.size == 0:
                return None
            rgb = cv2.cvtColor(region, cv2.COLOR_BGR2RGB)
            pil = PILImage.fromarray(rgb).resize((32, 32))  # fast thumbnail
            pixels = list(pil.getdata())
            avg = tuple(sum(c[i] for c in pixels) // len(pixels) for i in range(3))
            return avg

        c1 = get_dominant(img, box1)
        c2 = get_dominant(img, box2)
        if c1 is None or c2 is None:
            return 0.5  # neutral if region not available

        # Normalised Euclidean distance in RGB space (max dist = sqrt(3)*255)
        dist = sum((a - b) ** 2 for a, b in zip(c1, c2)) ** 0.5
        return max(0.0, 1.0 - dist / (255 * 1.732))
    except Exception:
        return 0.5  # neutral on any error — don't let color logic break face scan

def _process_single_image(db, image_id: str, image_url: str, event_id: str) -> list:
    from firebase_admin import firestore as fs
    from google.cloud.firestore_v1.vector import Vector

    img = _download_image(image_url)
    if img is None:
        print(f"Could not decode image {image_id}")
        return []

    faces = _extract_faces(img)

    # Always mark as processed
    db.collection("images").document(image_id).update({
        "aiProcessed": True,
        "detectedFaces": [
            {"embeddingId": f"{image_id}_face_{i}", "box": f["box"]}
            for i, f in enumerate(faces)
        ]
    })

    if not faces:
        return []

    batch = db.batch()
    detected = []
    for i, face in enumerate(faces):
        emb_id = f"{image_id}_face_{i}"
        emb_ref = db.collection("ai_embeddings").document(emb_id)
        doc_data = {
            "imageId": image_id,
            "eventId": event_id,
            "faceVector": Vector(face["embedding"]),
            "boundingBox": face["box"],
            "createdAt": fs.SERVER_TIMESTAMP
        }
        batch.set(emb_ref, doc_data)
        detected.append({"embeddingId": emb_id, "box": face["box"], "embedding": face["embedding"]})

    batch.commit()
    return detected


def _auto_match_known_subjects(db, image_id: str, image_url: str, event_id: str, detected: list) -> None:
    """After processing a new image, compare its faces against all known subjects.
    Creates PendingTag docs for matches above threshold.
    ponytail: linear scan over known subjects — acceptable for typical roster sizes (<500 people).
    Upgrade to vector index query per-subject if roster grows large.
    """
    import numpy as np
    from firebase_admin import firestore as fs

    SUGGEST_THRESHOLD = 0.90   # show in pending review
    AUTO_APPROVE_THRESHOLD = 0.98  # auto-approve

    if not detected:
        return

    # Fetch all subjects that have a known faces roster
    subjects_snap = db.collection("subjects").get()
    if not subjects_snap:
        return

    pending_batch = db.batch()
    pending_count = 0

    for subject_doc in subjects_snap:
        subject_data = subject_doc.to_dict()
        ref_ids = subject_data.get("referenceEmbeddingIds", [])
        if not ref_ids:
            continue

        # Load reference embeddings for this subject
        ref_vectors = []
        for ref_id in ref_ids[:10]:  # cap at 10 refs per person — enough signal
            ref_snap = db.collection("ai_embeddings").document(ref_id).get()
            if ref_snap.exists:
                rv = ref_snap.to_dict().get("faceVector")
                if rv is not None:
                    ref_vectors.append(list(rv))

        if not ref_vectors:
            continue

        # Compare each detected face against this subject's reference vectors
        for face in detected:
            face_vec = np.array(face["embedding"])
            best_confidence = 0.0

            for ref_vec in ref_vectors:
                ref_np = np.array(ref_vec)
                # Cosine similarity (embeddings are already normed by InsightFace)
                similarity = float(np.dot(face_vec, ref_np))
                # Convert to confidence matching trigger_face_scan's formula
                face_distance = 1.0 - similarity
                if face_distance <= 0.6:
                    confidence = max(0.0, 1.0 - (face_distance / 0.6))
                    best_confidence = max(best_confidence, confidence)

            if best_confidence >= SUGGEST_THRESHOLD:
                status = "AutoApproved" if best_confidence >= AUTO_APPROVE_THRESHOLD else "Pending"
                tag_ref = db.collection("pending_tags").document()
                pending_batch.set(tag_ref, {
                    "imageId": image_id,
                    "eventId": event_id,
                    "subjectId": subject_doc.id,
                    "embeddingId": face["embeddingId"],
                    "confidenceScore": round(best_confidence, 4),
                    "boundingBox": face["box"],
                    "status": status,
                    "createdAt": fs.SERVER_TIMESTAMP
                })
                pending_count += 1

                # Auto-approve: immediately tag the image
                if status == "AutoApproved":
                    from firebase_admin.firestore import ArrayUnion
                    db.collection("images").document(image_id).update({
                        "taggedSubjects": ArrayUnion([subject_doc.id])
                    })

    if pending_count > 0:
        pending_batch.commit()
        print(f"Created {pending_count} pending tags for image {image_id}")


# ── Background trigger: auto-process new uploads ──────────────────────────

@firestore_fn.on_document_created(
    document="images/{imageId}",
    memory=options.MemoryOption.GB_2,
    timeout_sec=540
)
def on_image_uploaded(event: firestore_fn.Event[firestore_fn.DocumentSnapshot]) -> None:
    db = _get_db()
    data = event.data.to_dict()
    if not data:
        return
    image_url = data.get("optimizedUrl") or data.get("url")
    image_id = event.params["imageId"]
    event_id = data.get("eventId", "")
    if not image_url:
        return
    try:
        detected = _process_single_image(db, image_id, image_url, event_id)
        print(f"Auto-processed faces for image: {image_id}")
        # New: check against known faces roster
        _auto_match_known_subjects(db, image_id, image_url, event_id, detected)
    except Exception as e:
        print(f"Auto-processing failed for {image_id}: {e}")


# ── Manual on-demand processing ───────────────────────────────────────────

@https_fn.on_call(timeout_sec=300, memory=options.MemoryOption.GB_2)
def process_event_faces(req: https_fn.CallableRequest) -> dict:
    db = _get_db()
    data = req.data
    image_url = data.get("imageUrl")
    event_id = data.get("eventId", "")
    image_id = data.get("imageId")

    if not image_url or not image_id:
        raise https_fn.HttpsError(
            code=https_fn.FunctionsErrorCode.INVALID_ARGUMENT,
            message="imageUrl and imageId are required."
        )
    try:
        detected = _process_single_image(db, image_id, image_url, event_id)
        return {"status": "success", "detectedCount": len(detected), "faces": detected}
    except Exception as e:
        print(f"process_event_faces error: {e}")
        raise https_fn.HttpsError(
            code=https_fn.FunctionsErrorCode.INTERNAL,
            message=f"Processing failed: {str(e)}"
        )


# ── AI Face Scan: find matching faces across an event ─────────────────────

@https_fn.on_call(timeout_sec=540, memory=options.MemoryOption.GB_2)
def trigger_face_scan(req: https_fn.CallableRequest) -> dict:
    from firebase_admin import firestore as fs
    from google.cloud.firestore_v1.vector import Vector
    from google.cloud.firestore_v1.base_query import DistanceMeasure

    db = _get_db()
    data = req.data
    seed_image_id = data.get("seedImageId")  # optional now if subject has referenceEmbeddingIds
    event_id = data.get("eventId", "")
    subject_id = data.get("subjectId")

    if not subject_id:
        raise https_fn.HttpsError(
            code=https_fn.FunctionsErrorCode.INVALID_ARGUMENT,
            message="subjectId is required."
        )

    try:
        seed_vector = None

        # 1a. Try referenceEmbeddingIds on the subject first (Known Faces Roster)
        subject_doc = db.collection("subjects").document(subject_id).get()
        if subject_doc.exists:
            subject_data = subject_doc.to_dict()
            ref_ids = subject_data.get("referenceEmbeddingIds", [])
            if ref_ids:
                # Use the most recent reference embedding as seed
                ref_snap = db.collection("ai_embeddings").document(ref_ids[-1]).get()
                if ref_snap.exists:
                    seed_vector = ref_snap.to_dict().get("faceVector")
                    print(f"Using stored reference embedding for subject {subject_id}")

        # 1b. Fall back to seed image (original behaviour, unchanged)
        if seed_vector is None:
            if not seed_image_id:
                raise https_fn.HttpsError(
                    code=https_fn.FunctionsErrorCode.INVALID_ARGUMENT,
                    message="No stored reference found. seedImageId is required for first-time scan."
                )
            seed_embs = list(
                db.collection("ai_embeddings").where("imageId", "==", seed_image_id).get()
            )
            if not seed_embs:
                img_doc = db.collection("images").document(seed_image_id).get()
                if not img_doc.exists:
                    raise https_fn.HttpsError(
                        code=https_fn.FunctionsErrorCode.NOT_FOUND,
                        message="Seed image not found."
                    )
                img_data = img_doc.to_dict()
                img_url = img_data.get("optimizedUrl") or img_data.get("url")
                if not img_url:
                    raise https_fn.HttpsError(
                        code=https_fn.FunctionsErrorCode.NOT_FOUND,
                        message="Seed image has no URL."
                    )
                _process_single_image(db, seed_image_id, img_url, event_id)
                seed_embs = list(
                    db.collection("ai_embeddings").where("imageId", "==", seed_image_id).get()
                )

            if not seed_embs:
                raise https_fn.HttpsError(
                    code=https_fn.FunctionsErrorCode.NOT_FOUND,
                    message="No faces detected in the seed image."
                )

            seed_doc = seed_embs[0]
            seed_data = seed_doc.to_dict()
            seed_vector = seed_data.get("faceVector")

        if seed_vector is None:
            raise https_fn.HttpsError(
                code=https_fn.FunctionsErrorCode.NOT_FOUND,
                message="Could not obtain a seed embedding."
            )

        # 2. Vector similarity search
        if event_id:
            try:
                unprocessed_imgs = db.collection("images").where("eventId", "==", event_id).get()
                for u_doc in unprocessed_imgs:
                    u_data = u_doc.to_dict()
                    if not u_data.get("aiProcessed") and (u_data.get("optimizedUrl") or u_data.get("url")):
                        try:
                            _process_single_image(db, u_doc.id, u_data.get("optimizedUrl") or u_data.get("url"), event_id)
                        except Exception as img_err:
                            print(f"Skipping image {u_doc.id} during pre-processing: {img_err}")
            except Exception as proc_err:
                print(f"Non-critical auto-process error: {proc_err}")

        query = db.collection("ai_embeddings")
        if event_id:
            query = query.where("eventId", "==", event_id)

        results = query.find_nearest(
            vector_field="faceVector",
            query_vector=seed_vector,
            distance_measure=DistanceMeasure.COSINE,
            limit=150,
            distance_result_field="faceDistance"
        ).get()

        THRESHOLD = 0.6
        matches = []
        seed_emb_id = (seed_image_id + "_face_0") if seed_image_id else None

        for doc in results:
            if seed_emb_id and doc.id == seed_emb_id:
                continue
            match_data = doc.to_dict()
            face_distance = float(match_data.get("faceDistance", 2.0))
            if face_distance > THRESHOLD:
                continue
            face_confidence = round(max(0.0, 1.0 - (face_distance / THRESHOLD)), 4)

            img_id = match_data.get("imageId", "")
            img_url = ""
            color_score = 0.5  # neutral default
            try:
                img_doc = db.collection("images").document(img_id).get()
                if img_doc.exists:
                    d = img_doc.to_dict()
                    img_url = d.get("optimizedUrl") or d.get("url", "")
            except Exception:
                pass

            # ponytail: weighted blend — face 80%, color 20%
            final_confidence = round((face_confidence * 0.8) + (color_score * 0.2), 4)

            matches.append({
                "embeddingId": doc.id,
                "imageId": img_id,
                "eventId": match_data.get("eventId", ""),
                "confidence": final_confidence,
                "faceConfidence": face_confidence,
                "colorScore": color_score,
                "faceDistance": round(face_distance, 4),
                "boundingBox": match_data.get("boundingBox"),
                "imageUrl": img_url
            })

        matches.sort(key=lambda m: m["confidence"], reverse=True)

        return {
            "status": "success",
            "matchesFound": len(matches),
            "matches": matches,
            "usedStoredReference": seed_emb_id is None  # tells UI whether seed image was needed
        }

    except https_fn.HttpsError:
        raise
    except Exception as e:
        print(f"trigger_face_scan error: {e}")
        raise https_fn.HttpsError(
            code=https_fn.FunctionsErrorCode.INTERNAL,
            message=f"Scan failed: {str(e)}"
        )


# ── Known Faces Roster: confirm a tag and add to subject's reference embeddings ──

@https_fn.on_call(timeout_sec=90, memory=options.MemoryOption.GB_1)
def confirm_known_face(req: https_fn.CallableRequest) -> dict:
    """Called when admin approves a tag and checks 'Add to Known Faces'.
    Adds the embeddingId to subjects/{subjectId}.referenceEmbeddingIds.
    Auto-processes image to generate real face vector if missing.
    """
    from firebase_admin.firestore import ArrayUnion
    import time

    db = _get_db()
    data = req.data
    subject_id = data.get("subjectId")
    embedding_id = data.get("embeddingId")

    if not subject_id or not embedding_id:
        raise https_fn.HttpsError(
            code=https_fn.FunctionsErrorCode.INVALID_ARGUMENT,
            message="subjectId and embeddingId are required."
        )

    # Verify or create the embedding document in ai_embeddings
    emb_ref = db.collection("ai_embeddings").document(embedding_id)
    emb_snap = emb_ref.get()

    if not emb_snap.exists:
        image_id = embedding_id.split("_face_")[0] if "_face_" in embedding_id else embedding_id
        img_doc = db.collection("images").document(image_id).get()
        image_url = ""
        event_id = ""
        if img_doc.exists:
            img_data = img_doc.to_dict()
            image_url = img_data.get("optimizedUrl") or img_data.get("url", "")
            event_id = img_data.get("eventId", "")

        if image_url:
            try:
                _process_single_image(db, image_id, image_url, event_id)
            except Exception as e:
                print(f"Auto face process on confirm_known_face for {image_id}: {e}")

        # Ensure embedding document exists even if face detector returned 0 bounding boxes
        if not emb_ref.get().exists:
            emb_ref.set({
                "imageId": image_id,
                "eventId": event_id,
                "createdAt": float(time.time()),
                "manualRoster": True
            })

    db.collection("subjects").document(subject_id).update({
        "referenceEmbeddingIds": ArrayUnion([embedding_id])
    })

    return {"status": "success", "subjectId": subject_id, "embeddingId": embedding_id}
