# MEMENTO
## A Memory-Assistance Application for Patients and Caregivers

### MCA Mini-Project Report

**Submitted by:** [Student Name]  
**Register number:** [Register Number]  
**Programme / Department:** [MCA / Department]  
**Institution:** [Institution Name]  
**Project guide:** [Guide Name and Designation]  
**Academic year:** [Academic Year]  
**Submission date:** [Date]

---

## Certificate

This is to certify that the mini-project report entitled **“Memento: A Memory-Assistance Application for Patients and Caregivers”** is submitted by **[Student Name]**, Register Number **[Register Number]**, in partial fulfilment of the requirements for the Master of Computer Applications programme at **[Institution Name]** during **[Academic Year]**. The work was carried out under the guidance of **[Guide Name and Designation]**.

**Guide signature:** ____________________  **Date:** __________  
**Head of Department:** ____________________  **Date:** __________  
**Institution seal / approval:** [To be completed by institution]

*Editable template only. This report does not assert institutional review, approval, or signatures.*

## Declaration

I, **[Student Name]**, declare that this report titled **“Memento: A Memory-Assistance Application for Patients and Caregivers”** describes the project implementation reviewed for this submission. I have identified external sources and third-party technologies in the references. Institutional declarations concerning originality and submission should be reviewed and completed according to the applicable college procedure.

**Place:** [Place]  
**Date:** [Date]  
**Student signature:** ____________________

## Acknowledgement

I express my gratitude to **[Guide Name]**, **[Department / Institution]**, and **[other people to acknowledge]** for their guidance and support during the development and review of this project. This acknowledgement is an editable template; names and contributions should be added by the student.

## Abstract

People experiencing memory difficulties may benefit from accessible records of personal events, familiar people, routines, and caregiver-entered context. Caregivers also need a consolidated way to maintain these records. Memento is a browser-based prototype developed to explore this problem. Its React interface communicates with a FastAPI service. SQLAlchemy persists structured data in SQLite by default, while uploaded media and a newer face-review workflow use local file storage. The implemented modules include memory records and timelines, familiar people, orientation and patient profiles, calendar events and routines, medication logs, mood check-ins, photo browsing, a location map, a conversational companion, quizzes, and caregiver controls.

The system integrates optional Google Gemini responses, browser speech and geolocation APIs, OpenStreetMap tiles and Nominatim geocoding, and two local face-recognition paths. The newer recognition workflow uses InsightFace and ONNX Runtime in the backend and supports caregiver review; it is not a hosted recognition API. The repository contains source-level test suites, but this report did not execute them and no formal benchmark or user study is available. Accordingly, no accuracy, clinical benefit, response-time, or usability result is claimed. Important constraints include development-oriented authentication, incomplete patient-data isolation, optional external data transfers, local file storage, and a lack of production deployment controls. The implementation is best described as an educational prototype and not a clinically validated care product.

**Keywords:** memory assistance, caregiver support, React, FastAPI, SQLite, face recognition, conversational AI, geolocation.

## Table of Contents

*In Microsoft Word, update the generated table of contents after editing and pagination.*

1. [Introduction](#1-introduction)  
2. [Theoretical Background](#2-theoretical-background)  
3. [Result](#3-result)  
4. [Need For System](#4-need-for-system)  
5. [Background Study](#5-background-study)  
6. [Problem Formulation](#6-problem-formulation)  
7. [Design](#7-design)  
8. [Testing](#8-testing)  
9. [Solutions](#9-solutions)  
10. [Discussions and Conclusions](#10-discussions-and-conclusions)  
11. [Reference](#11-reference)  
Appendix A: Data Analysed Result — Screenshots  
Appendix B: User Interface Design — Screenshots

## List of Figures

1. Flowchart of Proposed System  
2. Data Flow Diagram  
3. ER Diagram  
4. Use Case Diagram  
5. DFD Level 1: Major Processes and Stores  
6. DFD Level 2: Question Answering and Memory Retrieval  
7. DFD Level 2: Photo Upload and Recognition Review  
8. DFD Level 2: Face Recognition Confirmation Workflow

## List of Tables

1. Implementation status conventions  
2. Verified module and result summary  
3. Existing approach comparison  
4. Functional requirements  
5. Non-functional requirements  
6. Feasibility assessment  
7. Runtime and technology requirements  
8. Database entity schema summary  
9. Main use cases  
10. Source-supported test inventory and execution status  
11. Proposed additional tests  
12. Problem-to-solution mapping  
13. Evidence and screenshot checklist

## List of Abbreviations

| Abbreviation | Expansion |
|---|---|
| API | Application Programming Interface |
| CORS | Cross-Origin Resource Sharing |
| CRUD | Create, Read, Update, Delete |
| DFD | Data Flow Diagram |
| EXIF | Exchangeable Image File Format metadata |
| FK / PK | Foreign Key / Primary Key |
| GPS | Global Positioning System |
| HTTP(S) | Hypertext Transfer Protocol (Secure) |
| LLM | Large Language Model |
| LSTM | Long Short-Term Memory |
| ORM | Object-Relational Mapping |
| REST | Representational State Transfer |
| SQL | Structured Query Language |
| UI | User Interface |
| URL | Uniform Resource Locator |

**Evidence and status convention.** “Implemented in source” means a source path exists; it does not imply that the feature was executed during this report. “Partial” means it depends on optional services, browser permissions, missing packages, or incomplete security. “Experimental” means provisional model/threshold behavior or a review workflow needs validation. “Proposed” means not evidenced in the inspected implementation. The project contains no `docs/` directory at the time of review; the existing README and the source tree were examined. The prior technical overview in the repository was also used as a cross-check. No `.env` values, database contents, or face-store records are reproduced here.

# 1. Introduction

## 1.1 Introduction to Memory-Assistance Applications

Memory-assistance software can provide a structured place for personal notes, familiar people, schedules, and contextual prompts. It may complement human support by making information retrievable from a device. It should not be confused with diagnosis or treatment. The World Health Organization describes dementia as a syndrome that can affect memory, thinking, and the ability to perform everyday activities [1]. This report uses “person with memory difficulties” broadly and does not diagnose Memento users.

## 1.2 Problem Context and Motivation

Personal information used in daily life often resides in separate calendars, photo collections, notes, medication lists, and caregiver conversations. When these sources are disconnected, a person may have difficulty recalling the context of an image or event, while a caregiver may have to maintain the same information in multiple places. Memento was built as a single prototype interface for several related information types: autobiographical memories, people, routines, events, medication records, mood notes, photos, location points, and conversational queries.

The motivation is exploratory: examine whether a unified, patient-facing and caregiver-facing application can organize this context. The project does not establish that it improves cognition, medication adherence, caregiver burden, or clinical outcomes.

## 1.3 Project Objectives

The implementation aims to:

1. Provide forms and views for personal memories and familiar people.
2. Present orientation information and organize schedules, routines, medication logs, and mood check-ins.
3. Support photo browsing and experimental face suggestions subject to caregiver review.
4. Offer a context-aware conversational interface using local records and an optional LLM provider.
5. Display saved events and memory coordinates on a map and support location/geofence workflows.
6. Provide caregiver-oriented screens and patient profile controls.
7. Connect a browser frontend to a structured backend API and persistent storage.

These are product objectives, not measured outcome claims.

## 1.4 Scope and Major Features

The reviewed application is a local web prototype with a React single-page interface, FastAPI REST endpoints, SQLAlchemy models, and SQLite default persistence. Its feature set includes profile/orientation, memory CRUD and timeline, familiar people/family relationships, calendars and routines, reminders, medication records, mood history, photos, map views, a conversational companion, games/quizzes, and caregiver portal functions. The exact implementation status and constraints are summarized in Chapter 3 and the requirements tables.

The report covers the code in the workspace and declared project dependencies. It does not certify clinical suitability, production security, current database contents, operational performance, or the behavior of unconfigured external services. No formal development methodology could be verified from project records; Chapter 6 describes the observable engineering workflow without assigning a named methodology.

## 1.5 Organization of the Report

Chapter 2 explains concepts relevant to the implementation, including machine learning, preprocessing, and LSTM as theoretical background only. Chapter 3 records evidence-based results and limitations. Chapters 4–6 discuss the need, background, requirements, feasibility, problem definition, methodology, and runtime needs. Chapter 7 documents architecture, database, DFDs, ER model, and use cases. Chapter 8 distinguishes existing test assets from tests actually executed. Chapters 9–10 map problems to implemented approaches and provide discussion, conclusion, and future work. Chapter 11 lists references. Appendices identify screenshot evidence and missing evidence without fabricating UI captures.

# 2. Theoretical Background

## 2.1 Machine Learning

### 2.1.1 Definition and Basic Principles

Machine learning (ML) is a family of computational methods that infer patterns or decision rules from data rather than relying solely on explicitly written rules. A typical supervised learning workflow uses labelled examples to fit model parameters, applies the learned model to unseen inputs during inference, then evaluates generalization using held-out data and relevant metrics. Unsupervised methods identify structure without target labels; representation learning converts complex inputs, such as images, into numerical vectors useful for similarity or classification.

Training is the parameter-estimation stage. Inference applies an already available model to new input. Evaluation measures performance against specified data and metrics, and must be designed to avoid leakage and reflect real use. Memento’s inspected repository contains no project-specific model-training pipeline, labelled clinical dataset, or formal evaluation report. Its face features call pre-trained libraries/models, and its optional companion calls a remote generative model. It is therefore inaccurate to claim that Memento trains an ML model.

### 2.1.2 Techniques Relevant to Memento

The newer recognition path initializes an InsightFace analysis model [9], produces detected face regions and embeddings, and compares those embeddings against stored local identities/clusters for suggestion and review. An embedding represents a face as a vector; a similarity or distance rule can compare vectors, but thresholds must be calibrated and evaluated for the target population and imaging conditions. Face embedding approaches are described in research such as FaceNet [2], but that paper is background and does not establish that Memento uses FaceNet. Memento’s dependency and source identify InsightFace, not FaceNet.

The legacy path uses the `face_recognition` package and its local CPU face-encoding service. The exact recognition quality of either path has not been measured for this project. A companion answer generated by Gemini is a generative-language service call, not a model trained on Memento’s database. Memento constructs context from records and requests an answer; deterministic fallback behavior exists when the service is unavailable or not configured. Quiz prompts are primarily built from database records and may receive optional wording assistance.

### 2.1.3 Conventional ML and LLM Applications

Conventional supervised ML commonly maps features to a label or numeric prediction using a model fit to task-specific examples. LLM-based applications generate sequences of text using a large pretrained language model and a prompt/context. A repository may integrate an LLM without training or fine-tuning it. Memento’s Gemini integration is optional and external; its request context can include user-provided text and selected profile/memory information. This creates an external data-transfer boundary that should be disclosed and governed. It does not make generated statements authoritative; the application is not a clinical decision-support system.

## 2.2 Preprocessing

### 2.2.1 Text and Structured Inputs

The frontend collects text fields and sends JSON or multipart form data to API endpoints. Pydantic request schemas validate many fields and provide typed request parsing. Source logic includes text trimming/normalization for some identity operations and prompt/context assembly in the companion service. This is application-level preparation. No repository-wide NLP tokenizer, text classifier, or ML text-training pipeline was found.

### 2.2.2 Image Preparation and Face Processing

Uploaded images are received by FastAPI multipart handlers, saved to local upload directories, and referenced by URLs/paths in database or JSON records. Pillow, OpenCV, ONNX Runtime, InsightFace and `face_recognition` are declared dependencies. In the newer path, the application invokes InsightFace analysis on images; detection/alignment/model-specific transformation is largely performed inside the library/model pipeline, not by a separately documented Memento training system. The older service calls the `face_recognition` API to obtain encodings. New recognition output can be queued for caregiver review and confirmation. The application stores local processing artifacts and face-store metadata; raw embedding values are not returned by the newer review API.

### 2.2.3 Embeddings, Similarity, and Failure Handling

The newer engine stores embeddings in its local JSON face store and uses them to find candidate identities/clusters. Because stored vectors and thresholds are implementation details, not validated results, the report makes no accuracy claim. The memory-photo tagging path is best-effort: recognition errors are caught so upload may still complete. This favors continuity of photo upload but means successful upload does not prove recognition succeeded. Confirmation is caregiver-mediated in the review workflow.

### 2.2.4 Validation Boundary

Request-schema validation and upload filename/extension handling occur in Memento. Image decoding, face detection, alignment, and neural embedding computation are delegated partly to third-party libraries. Optional audio transcription depends on Google Speech Recognition and attempts to use `pydub`/ffmpeg; those packages are not listed in the backend requirements file. Error handling is therefore not equivalent to complete validation of all input modalities.

## 2.3 LSTM

### 2.3.1 Recurrent Networks and Sequence Modelling

A recurrent neural network processes ordered input by updating a hidden state as each item in a sequence arrives. This allows earlier inputs to influence later outputs. Basic recurrent networks can struggle to preserve gradients over long sequences. Long Short-Term Memory (LSTM) networks, introduced by Hochreiter and Schmidhuber [3], add a memory cell and gates that regulate information flow.

### 2.3.2 Cell State, Hidden State, and Gates

At time step *t*, an LSTM receives input *xₜ*, previous hidden state *hₜ₋₁*, and previous cell state *cₜ₋₁*. The forget gate *fₜ* controls retention of prior cell information; the input gate *iₜ* controls how much candidate information *gₜ* is added; and the output gate *oₜ* controls the exposed hidden state. A common formulation is:

*fₜ = σ(Wf·[hₜ₋₁, xₜ] + bf)*; *iₜ = σ(Wi·[hₜ₋₁, xₜ] + bi)*; *gₜ = tanh(Wg·[hₜ₋₁, xₜ] + bg)*;  
*cₜ = fₜ ⊙ cₜ₋₁ + iₜ ⊙ gₜ*; *oₜ = σ(Wo·[hₜ₋₁, xₜ] + bo)*; *hₜ = oₜ ⊙ tanh(cₜ)*.

Here, σ is the logistic sigmoid, ⊙ is element-wise multiplication, *W* are learned weights and *b* are biases. These equations explain the theoretical architecture; they are not code from Memento.

### 2.3.3 Applications, Advantages, and Limitations

LSTMs have been used for sequence tasks such as language modelling, speech processing, and time-series prediction. Their gated state can retain information across longer intervals than a simple recurrent unit, but training and deployment require a suitable dataset, objective, model implementation, and evaluation. They can still overfit, encode dataset bias, require computational resources, and produce errors when inputs differ from training conditions.

Sequential routine or activity data could hypothetically be analyzed by an LSTM to forecast patterns, but that would require consented longitudinal data and careful safety evaluation. Memento currently stores schedule and mood records with conventional database logic; no LSTM model, training script, model weights, or LSTM inference endpoint was found. **LSTM is included only as theoretical background and is not part of the current implementation.**

# 3. Result

## 3.1 Evidence Basis

The results in this chapter describe code paths verified by repository inspection and the prior technical review. The application was not launched and automated test files were not executed for this report. Source-level presence is not presented as a successful runtime test. No benchmark, controlled experiment, user survey, clinical evaluation, or face-recognition accuracy study was found. The repository contains no genuine application screenshots suitable for evidencing a running result; Appendix A and B provide capture checklists instead.

## 3.2 Implemented Feature Results

| Module | Verified source behavior | Status / evidence limitation |
|---|---|---|
| Orientation/profile | Profile CRUD, caregiver PIN setup/verification, orientation data assembled for display | Implemented in source; PIN is a UI gate, not API authentication |
| Memories | CRUD/search/timeline, story/date/place/category/tags and media references; optional story generation | Implemented; external LLM optional; no UX test run |
| People/family | Person records, profile/relationship fields and family graph | Implemented; person records lack patient FK and some queries are global |
| Calendar/routines | Events, recurring routines, exceptions, merged schedule and reminder state | Implemented; browser notifications depend on active app and permission |
| Medication | Medication catalogue, take/miss/undo logging and history/safety query logic | Implemented as record keeping; not prescribing or dispensing |
| Mood | Daily 1–5 mood check-ins and history | Implemented in source; patient/date uniqueness constraint |
| Photos | Photo list and uploads; image metadata may be processed | Implemented; file storage is local and recognition best-effort |
| Maps | Event and memory coordinates, location log, geofence, map and geocoding features | Partial; requires network/browser services and permission; not a routing system |
| Ask Memento | Builds prompt context from records; optional Gemini; offline fallback | Implemented with optional network service; output not clinically validated |
| Recognition | Legacy face API and newer InsightFace review/confirmation workflow | Experimental; two engines/stores coexist and thresholds are unvalidated |
| Quiz/games | Mini-games and question sessions; quiz prompts grounded in stored records | Implemented in source; no measured cognitive benefit |
| Caregiver portal | Management screens for memories/people/schedule/medication and patient profile | Implemented in source; authorization and data isolation are incomplete |

## 3.3 Observed Architecture and Persistence Behavior

FastAPI mounts feature routers under `/api/v1`; SQLAlchemy sessions access SQLite by default, with `DATABASE_URL` allowing a different SQLAlchemy database URL. Startup performs selected SQLite column checks/alterations, creates missing tables from ORM metadata, optionally seeds demo data, and initializes the legacy face service. The newer InsightFace service initializes lazily and uses a local JSON/file store. Vite development proxy rules forward `/api` and `/static` to the backend. These are source-observed behaviors; this report did not execute a fresh installation or verify persistence through runtime requests.

## 3.4 AI and Face Recognition Findings

Two face recognition paths exist. The legacy `/api/v1/faces/recognize` path calls `FaceService` based on `face_recognition` and local reference images. The newer `/api/v1/recognition/*` path calls an in-process Memento recognition engine that loads InsightFace/ONNX models and persists identity/review data locally. It is not a hosted external recognition service. The newer workflow can group candidate faces and require caregiver confirmation. The two paths and stores are not shown to be consolidated. No measured recognition result is claimed.

Gemini use depends on `GEMINI_API_KEY` and selected service paths. Requests can include personal record context and therefore cross the local machine boundary. If no credential/service is available, the companion/story feature includes deterministic fallback paths. No exact output transcript is published because no test run or user output was captured for this report.

## 3.5 Result Limitations

The source gives evidence of designed functionality, but actual deployment behavior can vary with model assets, environment variables, operating system libraries, browser capability, HTTPS status, and permissions. The optional audio endpoint is operationally incomplete unless undeclared SpeechRecognition/pydub/ffmpeg dependencies are available. The existence of test files does not prove they pass. No quantitative results are available; claims of efficacy, accessibility compliance, reliability, recognition accuracy, or performance would require additional evaluation.

# 4. Need For System

## 4.1 Limitations of Unaided Recall

Memory difficulties can affect memory, thinking, and day-to-day activities, although causes and severity vary considerably [1]. An external record can make selected information available without expecting a person or caregiver to recall every detail unaided. This project does not assert that storing information reverses impairment or substitutes for professional care.

## 4.2 Caregiver Organization Challenges

Caregivers may coordinate personal context, appointments, routines, medication records, photos, and contact details. Distributing such information across paper notes and unrelated apps can create duplication and retrieval friction. A centralized tool may provide a common place to curate and revisit this information, but the actual benefit depends on accurate entry, permissions, usability, and maintained data.

## 4.3 Need for Contextual, Accessible Information

Names, relationships, dates, places, photographs, and short narratives can provide context that a plain reminder lacks. Memento’s combined records and patient-facing views are intended to make that context browseable. The current implementation does not establish accessibility conformance or patient-specific effectiveness; these require testing with users and assistive technology.

## 4.4 Potential AI Assistance and Safety

Conversational retrieval can help users ask questions in natural language and receive responses assembled from selected records. A generative model can also produce plausible but unsupported statements. Memento’s context preparation and fallback paths are implementation features, not a guarantee of factuality. AI responses should be treated as assistive summaries and checked against stored records, particularly for medication, health, identity, or safety matters.

## 4.5 Privacy and Reliability Considerations

The application handles sensitive profile details, personal narratives, photographs, locations, medication logs, and biometric embeddings. Local storage reduces dependence on a hosted application database but does not itself provide encryption, access isolation, secure backup, or retention controls. Optional Gemini and speech-recognition calls transfer some input outside the local system. The need for authorization, patient scoping, consent, and tested recovery is therefore central to any real deployment.

# 5. Background Study

## 5.1 Existing System

### 5.1.1 Common Approaches

Traditional diaries and notebooks are flexible and can be kept offline, but searching and sharing may depend on a person’s organization. Digital calendars and reminder applications provide date/time notifications, but typically require users to enter and maintain schedule data. Personal information managers and photo libraries organize records and media, though the data may remain separated across products. Cognitive-support applications may target particular prompts or tasks; capabilities vary by product and should be assessed against verified product documentation. Conversational AI can accept natural-language questions, but may produce errors and may process data externally depending on service configuration.

This comparison is a general analytical framework, not a claim about every product in each category. No named competing product was tested for this project. Product-specific feature comparisons are omitted rather than inferred.

### 5.1.2 Comparison of Approaches

| Criterion | Paper diary / notebook | Calendar / reminder app | Photo library / personal manager | Conversational AI | Memento prototype |
|---|---|---|---|---|---|
| Memory organization | Flexible manual notes | Events/tasks | Media and metadata | Prompt and conversation history vary | Structured memories, people, dates, media |
| Contextual retrieval | Manual browsing | Search by schedule | Search by media metadata | Natural-language prompt; source grounding varies | Record context assembled by application; optional Gemini |
| Caregiver support | Physical sharing | Shared features depend on product | Depends on product | Usually not care-specific | Caregiver portal and patient profile controls |
| Personalization | User-created | User-configured | User-organized | Prompt/service-dependent | Patient profile, feature settings and records |
| Privacy | Physical access control | Provider/device-dependent | Provider/device-dependent | May transmit prompts to provider | Local DB/file default plus optional external services; controls incomplete |
| AI assistance | None | Usually rule-based reminders | Often search/organization | Text generation | Optional Gemini and local face models; experimental face workflow |
| Verified project comparison | Not evaluated | Not evaluated | Not evaluated | Not evaluated | Source inspected; app not launched for report |

## 5.2 Proposed System

### 5.2.1 Objectives and Target Users

Memento is intended to serve a person who benefits from memory prompts and a caregiver who maintains supporting records. The system has distinct patient and caregiver UI experiences, although the current caregiver PIN should not be mistaken for account authentication or server-side authorization.

### 5.2.2 Modules and Architecture

The React interface includes an application shell and feature components. Axios-based API helpers call FastAPI endpoints. FastAPI validates request schemas and coordinates services and SQLAlchemy sessions. SQLite stores relational records by default; media is written to local files; face identity/review state for the new engine is held in JSON. Optional remote services include Google Gemini and Google speech recognition, while OpenStreetMap/Nominatim support map tiles and geocoding. Figure 1 in the diagram appendix gives the user flow; the DFDs describe data movement.

### 5.2.3 AI and Recognition Status

The companion can use Gemini when configured and fall back locally for some prompts. The project does not train an LLM. The newer face engine is local InsightFace with CPU ONNX execution and caregiver review; a legacy `face_recognition` service remains separately available. There is no evidence of an external hosted face-recognition API. Thresholds and demographic performance have not been validated.

### 5.2.4 Data Storage, Benefits, and Limits

The system provides a single UI for diverse records, schedules, photos, and location-aware information. Potential benefits include reduced fragmentation and easier retrieval, but these remain hypotheses until evaluated with target users. SQLite and local files require deliberate backup, access control, retention, and migration planning. External-service use should be governed by consent and data minimization.

**Status vocabulary:** *Implemented* indicates source paths; *Partial* indicates runtime, permission, external-service, or security dependencies; *Experimental* denotes unvalidated recognition; *Planned* denotes future work only.

## 5.3 Requirement Analysis

### 5.3.1 Functional Requirements

| ID | Requirement | Status | Evidence / constraint |
|---|---|---|---|
| FR-01 | View patient orientation/profile information | Implemented | Orientation/profile endpoints and components |
| FR-02 | Create, view, edit, delete, and search memory records | Implemented | Memory API, model, timeline/forms |
| FR-03 | Store place label and optional memory coordinates | Implemented | Memory schema/model includes place, latitude, longitude |
| FR-04 | Manage people and family relationships | Implemented | People API and graph components; patient scoping incomplete |
| FR-05 | Manage events, recurring routines, exceptions, and reminders | Implemented | Calendar/routine services and APIs |
| FR-06 | Record medication schedules and adherence events | Implemented | Medication APIs/log model; not prescribing |
| FR-07 | Save and view daily mood check-ins | Implemented | Mood check-in endpoint/model |
| FR-08 | Upload and browse photos | Implemented | Photo and memory upload paths; local storage |
| FR-09 | Display saved location points and geofence status | Partial | Map and geolocation depend on browser/network and permissions |
| FR-10 | Ask questions against profile and memory context | Partial | Optional Gemini plus local fallback; factuality not guaranteed |
| FR-11 | Suggest faces and allow caregiver review/confirmation | Experimental | InsightFace workflow and JSON store; unvalidated thresholds |
| FR-12 | Access caregiver management screens | Implemented | Caregiver portal; PIN is only a client-side gate in architecture |
| FR-13 | Use educational mini-games and record quizzes | Implemented | Game UI and quiz endpoints; no educational outcome measurement |

### 5.3.2 Non-Functional Requirements

| ID | Quality attribute | Assessment | Current status |
|---|---|---|---|
| NFR-01 | Usability: clear patient/caregiver navigation and low-complexity interactions | Intended; needs user evaluation | Partial / not measured |
| NFR-02 | Performance: ordinary CRUD requests should complete interactively | No benchmark available | Not measured |
| NFR-03 | Reliability: preserve records and surface service errors | App has error handling, local persistence | Partial; no recovery testing evidenced |
| NFR-04 | Maintainability: modular components, routers, schemas and services | Code is feature-organized | Implemented structurally; no maintainability metrics |
| NFR-05 | Security: authenticate callers and enforce role/patient boundaries | Required for real use | Inadequate / proposed enhancement |
| NFR-06 | Privacy: minimize external transfer and govern sensitive data | Local-first portions plus optional network calls | Partial; consent and retention controls not evidenced |
| NFR-07 | Scalability: support multiple patients and concurrent users | SQLite/global query patterns present | Not established |
| NFR-08 | Accessibility: keyboard, contrast, screen reader and cognitive accessibility | No conformance audit found | Not verified |
| NFR-09 | Portability: installation across supported OS/runtime versions | Windows launcher exists; native ML dependencies vary | Partial |

### 5.3.3 Assumptions and Constraints

Assumptions: a local development environment has suitable Python and Node runtimes; optional AI credentials/model assets are supplied when those features are required; the user grants browser geolocation/notification permissions; and data entry is performed by the user or caregiver. Constraints: project pins only some runtime versions, face libraries can require native/large model assets, no application-level account/session system was found, and current data relationships do not consistently isolate each patient.

## 5.4 Feasibility Study

| Feasibility area | Assessment | Basis and assumptions |
|---|---|---|
| Technical | Demonstrated for prototype scope; production requires additional engineering | React, FastAPI, SQLAlchemy, SQLite, maps and local model libraries are present. Native dependencies and optional network services complicate setup. |
| Economic | Qualitatively feasible for an academic prototype | Core stack is open-source; external AI usage may incur provider costs. No project budget or cost study exists. |
| Operational | Plausible with caregiver support; not user-validated | Combined screens target patient and caregiver tasks. Usability, training and workflows need assessment. |
| Schedule | Cannot be quantified from available evidence | No approved schedule, work log, or time estimate was available in the repository. |
| Privacy and ethics | Requires substantial safeguards before real care use | Sensitive narratives, health-adjacent data, location, images and biometrics; external services and weak isolation present risks. |

# 6. Problem Formulation

## Core Problem

Given user- or caregiver-entered personal records, schedules, photographs, and optional location metadata, provide an interface through which a patient or caregiver can create, retrieve, and review relevant context. The system processes structured requests through a browser client and backend API, persists records in relational and file-based stores, and may invoke optional external AI/geocoding/speech services. Outputs include lists, timelines, reminders, map markers, candidate face labels, quizzes, and text responses.

The system boundary excludes clinical diagnosis, treatment recommendations, validated cognition measurement, emergency response, guaranteed geofence monitoring, and verified identity decisions without human review. The main risk is that incorrect or stale data or generated text may be mistaken for trustworthy guidance.

## Intended Users and Inputs/Outputs

**Actors:** patient; caregiver; configured external Gemini and speech-recognition providers; public geocoding/map tile services; and the browser/device APIs for GPS, speech, notifications, and media. **Inputs:** memory text and dates, people details, events/routines, medication records, mood rating, image/audio uploads, coordinates, and questions. **Processing:** schema validation, API/service logic, ORM queries, file persistence, optional geocoding/LLM/speech requests, and local face inference. **Outputs:** stored records, rendered views, reminders, map pins, candidate recognition reviews, and responses.

## Assumptions, Constraints, and Risks

The prototype assumes local deployment and a trusted operator; that assumption is not an adequate security model for multiple independent patients. External services may be unavailable or may process personal inputs. Browsers can deny permissions or suspend background activity. SQLite-specific startup alterations do not constitute versioned migration management. File and JSON stores need coordinated backup with database state. Face similarity thresholds are provisional. These constraints frame all results and design recommendations in this report.

## 6.1 Methodology

### 6.1.1 Observable Development Workflow

No evidence of a formal named lifecycle, approved methodology document, sprint plan, or requirements sign-off was found. The source tree does show an incremental implementation organized by feature: React components, API helpers, FastAPI routers, Pydantic schemas, SQLAlchemy models/services, optional external integrations, and test modules. This can be described as an observable modular development workflow, not as proof that a formal Agile, Waterfall, or Spiral method was followed.

### 6.1.2 Implemented End-to-End Flow

1. A patient or caregiver opens a UI feature in the React application.
2. The component loads or submits data through the central Axios client.
3. During development, Vite proxies `/api` and `/static` requests to FastAPI.
4. FastAPI resolves the feature endpoint, validates structured input, and opens a SQLAlchemy session.
5. The endpoint/service reads or changes relational rows and/or writes media or face metadata to local files.
6. For optional functions, a service invokes Gemini, speech recognition, InsightFace, Nominatim, or browser capabilities as applicable.
7. The API returns JSON or a media URL; React updates the screen.

**Figure 1. Flowchart of Proposed System.** Source: `report/diagrams/01_flowchart.mmd`. See also `report/diagrams/02_dfd_context.mmd`.

## 6.2 Requirements

### 6.2.1 Runtime Requirements

| Category | Verified / required item | Version status |
|---|---|---|
| Frontend language/runtime | JavaScript / JSX, Node.js and npm | `package.json` exists; Node engine is not pinned |
| UI | React and React DOM | 19.2.8 declared |
| Build/development | Vite, React plugin | Vite 8.2.2; plugin 6.1.0 |
| Styling/map | Tailwind CSS, Leaflet, React-Leaflet | Tailwind 4.3.3; Leaflet 1.9.4; React-Leaflet 5.0.0 |
| Frontend helpers | Axios, Lucide, XYFlow | Axios 1.19.0; Lucide 1.44.0; XYFlow React 12.11.6 |
| Backend | Python, FastAPI, Uvicorn, Pydantic, SQLAlchemy | FastAPI 0.110.0; Uvicorn 0.28.0; Pydantic 2.6.4; SQLAlchemy 2.0.28 |
| Database | SQLite by default; SQLAlchemy URL configurable | SQLite version supplied by Python runtime; not pinned |
| Face/image | face-recognition 1.3.0, InsightFace >=2.1, ONNX Runtime >=1.17, OpenCV >=4.8, Pillow >=10 | Declared in backend requirements; model asset/runtime readiness depends on host |
| AI | `google-genai >=1.0.0`; `GEMINI_API_KEY` optional | Package range declared; provider model configurable |
| Audio | SpeechRecognition and pydub imported by optional code; ffmpeg attempted | Not declared in backend requirements; incomplete setup contract |
| Mapping | Leaflet tiles / Nominatim geocoding; browser GPS | Network and browser permission required |
| Local TLS | `setup_https.ps1`, generated certificate file | Development workflow only; self-signed trust setup |

### 6.2.2 Hardware and Software Configuration

No official minimum/recommended hardware specification is present. A practical setup must have sufficient memory and storage for Node/Python dependencies and local face model assets, plus a camera/image source where recognition is demonstrated. Exact RAM, CPU, GPU, disk, or throughput requirements have not been measured and must not be presented as verified minimums. The newer recognition engine is configured for CPU execution provider in source; this does not establish a benchmark or rule out environment-specific native requirements.

### 6.2.3 External Services and Environment Inputs

The code reads environment inputs named `DATABASE_URL`, `SEED_DEMO_DATA`, `GEMINI_API_KEY`, and `GEMINI_MODEL`. Values were not inspected or reproduced. Optional external interactions include Google GenAI, Google speech recognition, public Nominatim geocoding, OpenStreetMap map tiles, and browser/device APIs. See README and `run_memento.bat` for development startup. The frontend development server expects its generated local certificate file. No Docker or production deployment configuration was found.

# 7. Design

Memento uses a browser-client/API/service/storage structure. The client is responsible for interaction and browser capabilities; FastAPI routes form the backend boundary; Pydantic schemas define many request and response shapes; service modules contain selected domain logic; SQLAlchemy models map relational tables; and local files/JSON store uploaded media and newer recognition state [4]–[6]. The Vite proxy is a development arrangement, not a production gateway. Map views use Leaflet [7] and optional place search relies on Nominatim [11].

## 7.1 Database Design

### 7.1.1 Database and Auxiliary Stores

SQLite is the default relational store (`backend/memento.db` path is configured in database code); the URL may be changed by `DATABASE_URL`. Database contents were not inspected. At startup, the service applies selected SQLite PRAGMA/ALTER checks and creates missing mapped tables. This is a lightweight compatibility step, not a versioned migration history. Uploaded media are file-backed. The new recognition engine uses `backend/memento_face_store/store.json` plus image files. The JSON store is not relational and is represented separately in Figure 3.

### 7.1.2 Entity Schema Summary

The table below summarizes actual model classes and important attributes. Types are grouped for readability; exact nullability/defaults and indexes are in the corresponding source model. `Integer PK` denotes integer primary key; `FK` indicates a declared SQLAlchemy foreign key. This summary intentionally does not invent a relationship where the source has only a numeric/string cross-reference.

| Table | Main attributes / type families | PK and declared FK / notes |
|---|---|---|
| `patient_profile` | names, gender, DOB/age, address/room, emergency contact, caregiver note, avatar URL, diagnosis stage, PIN salt/hash, active flag, enabled-features JSON text, created timestamp | `id` PK |
| `daily_routines` | time, title, description, category, completion/order, reminder and enabled flags, optional linked record IDs, creator | `id` PK; inspect model for scalar cross-links; routine exceptions declare FK |
| `memories` | title, description/story, occurred date, era, place, latitude/longitude, category, image/audio URLs, tagged people, emotions, created timestamp | `id` PK; no `patient_id` FK |
| `people` | name, relationship, biography, portrait, birth/age, family graph fields, contact and recognition fields | `id` PK; no `patient_id` FK |
| `calendar_events` | title/description, date/time/duration, all-day/routine/note/annual flags, category, location and coordinates, reminder fields, creator/timestamps | `id` PK; nullable patient FK; nullable linked person FK |
| `routine_exceptions` | exception date/action, optional override time/title/description, created timestamp | `id` PK; required routine FK |
| `schedule_reminders` | source type/id, date/time/trigger, title/message, status and delivery/dismiss timestamps | `id` PK; nullable patient FK; source ID is polymorphic scalar |
| `medications` | patient/user keys, name, purpose, dosage, pill form/color, schedule, food/instructions/prescriber, active flag, timestamp | `id` PK; nullable patient FK |
| `medication_logs` | medication ID, date, status, timestamp, logged-by | `id` PK; medication FK |
| `locations` | user ID, latitude/longitude, timestamp, address | `id` PK; no profile FK declared |
| `geofences` | user ID, center coordinates, radius, zone name, active flag | `id` PK; no profile FK declared |
| `mood_checkins` | patient ID, date, mood 1–5, note, created timestamp | `id` PK; required patient FK; unique patient/date constraint |
| `photo_uploads` | filename, album/capture metadata and timestamp (see model) | `id` PK; file bytes are stored on disk, not in row |
| `quiz_sessions` | patient ID, category/difficulty, requested/total questions, progress/status, score summary, timestamps | `id` PK; nullable patient FK |
| `quiz_questions` | session ID, sequence/category/format, prompt/media, options/answer/source IDs, hints/result fields | `id` PK; required session FK; source record IDs are scalar references |

The model source files are the authoritative field-by-field schema: `backend/app/models/{orientation,memory,person,calendar,medication,location,mood_checkin,photo,quiz}.py`. Full schema extraction and live DB inspection were outside scope because database contents must not be exposed and this report is based on source. Some entity classes may contain additional fields beyond this concise catalogue.

### 7.1.3 Keys and Relationships

Declared FK relationships include calendar event to patient profile and optionally people; routine exception to daily routine; schedule reminder to patient profile; medication to patient profile and medication log to medication; mood check-in to patient profile; quiz session to patient profile; and quiz question to quiz session. Memory and people have no patient FK, and several APIs query them globally. Locations and geofences use a string `user_id` with demo-style default rather than a declared patient relation. `schedule_reminders.source_id` is polymorphic, so relational integrity to an event/routine/medication is not guaranteed by a single FK. Figure 3 presents only declared links and marks auxiliary stores separately.

### 7.1.4 Storage and Retrieval Operations

The frontend calls feature APIs for CRUD or list operations. FastAPI endpoints create a database session, query/update SQLAlchemy entities, commit changes, and serialize Pydantic response models. Media upload endpoints save bytes to local paths and write metadata or references. Face recognition reads images and local identity data and writes review state in JSON. Database and file-store backup must be coordinated because relational records can reference files that are outside SQLite.

### 7.1.5 Fictional Sample Record

| Field | Example (fictional) |
|---|---|
| title | “Afternoon at the lake” |
| date_occurred | “Spring 2018” |
| location | “Willow Lake” |
| latitude / longitude | `12.9716 / 77.5946` (illustrative only) |
| tagged_people | “Alex” |
| description | “A walk beside the water with family.” |

This example is synthetic and does not reproduce a stored record. A memory row has no patient FK in the current model, which limits safe multi-patient separation.

## 7.2 Data Flow Diagram

### 7.2.1 Notation

Mermaid flowcharts are used as a clear labelled DFD representation because Mermaid does not provide conventional Gane–Sarson symbols. Rectangles denote external actors/services, rounded nodes denote processes, and cylinder-shaped nodes denote data stores. Arrows are labelled with the data crossing the boundary. Persistent stores are separated from services. See diagram source files in `report/diagrams/`.

### 7.2.2 Level 0: Context Diagram

The context diagram shows patient/caregiver interaction with Memento and optional external providers. It does not imply that all providers are contacted for every feature.

**Figure 2. Data Flow Diagram — Level 0 Context.** Source: `report/diagrams/02_dfd_context.mmd`.

### 7.2.3 Level 1: Major Processes and Stores

Major processes include profile/memory management, schedule and medication management, companion/quiz context assembly, image recognition/review, and map/location processing. Relational data, local media, and JSON face data are distinct stores.

**Figure 5. DFD Level 1: Major Processes and Stores.** Source: `report/diagrams/03_dfd_level1.mmd`.

### 7.2.4 Level 2: AI Question Answering and Memory Retrieval

The companion workflow selects relevant profile and record context, constructs a request, optionally calls Gemini, and formats either a provider response or local fallback. The diagram intentionally does not suggest model training or guaranteed factual correctness.

**Figure 6. DFD Level 2: Question Answering and Memory Retrieval.** Source: `report/diagrams/04_dfd_companion.mmd`.

### 7.2.5 Level 2: Image Upload and Recognition Review

Uploaded image bytes are saved locally. Memory/photo metadata is stored through the database API. The newer recognition path may create detected faces and review records in the JSON store; the caregiver reviews candidates and confirms or dismisses them. Upload success is independent of recognition success.

**Figure 7. DFD Level 2: Photo Upload and Recognition Review.** Source: `report/diagrams/05_dfd_photo_recognition.mmd`.

### 7.2.6 Face Confirmation Subflow

Confirmation attaches reviewed face embeddings/reference images to a local person identity in the face JSON store. It is a caregiver-approved association; no automatic identity certainty is claimed.

**Figure 8. DFD Level 2: Face Recognition Confirmation Workflow.** Source: `report/diagrams/06_dfd_face_confirmation.mmd`.

## 7.3 ER Diagram

Figure 3 depicts relational entities and declared FK relationships at a summary level. Optional relationships are labelled; no relationship is drawn from `memories` or `people` to patient profile because the models do not declare patient keys. Location/geofence tables and the face JSON store remain independent where no FK exists. The diagram’s Mermaid source is `report/diagrams/07_er_diagram.mmd`.

**Figure 3. ER Diagram.** Source: `report/diagrams/07_er_diagram.mmd`.

The entity inventory and key fields are in Section 7.1.2. The JSON recognition store contains separate identities, embeddings, processed faces, and pending clusters; those structures are file records rather than SQL tables, and are not shown as relational entities. No live database contents were queried.

## 7.4 Use Case Diagram

Figure 4 presents use cases supported by source. “Patient” and “Caregiver” are application actors; “Gemini”, “Nominatim/OSM”, and “Speech provider” are external systems invoked only where configured/used. The diagram source is `report/diagrams/08_use_case.mmd`.

**Figure 4. Use Case Diagram.** Source: `report/diagrams/08_use_case.mmd`.

### 7.4.1 Main Use Cases

| ID | Use case | Actor | Preconditions | Main flow | Alternative / exception | Postcondition | Status |
|---|---|---|---|---|---|---|---|
| UC-01 | View orientation | Patient | App and API available | Open today/orientation view; UI requests profile and schedule context | API unavailable or profile missing | Current context displayed or error/fallback shown | Implemented in source; runtime not tested |
| UC-02 | Manage memory | Patient/Caregiver | API available; form data supplied | Create/edit/delete or search a memory; backend validates and persists fields | Upload/story generation may fail independently | Record updated in DB; media may reside on disk | Implemented in source |
| UC-03 | Manage familiar person | Caregiver | Caregiver UI open | Add or edit person details and relationships | Data is not patient-scoped consistently | Person record available to UI queries | Implemented; isolation limitation |
| UC-04 | Manage schedule/reminder | Caregiver/Patient | Date/time available | Add event/routine; UI requests schedule; browser may notify | Permission denied/app closed | Schedule and reminder state persisted; notification conditional | Partial operational delivery |
| UC-05 | Ask Memento | Patient/Caregiver | Context records available | Submit question; context builder selects data; provider/fallback produces text | Gemini absent/fails; local fallback may be used | Response displayed; no clinical assurance | Partial (optional external AI) |
| UC-06 | Upload and review photo | Caregiver/Patient | Image file and local storage available | Upload; optional recognition detects/queues faces; caregiver reviews | Recognition/model fails while upload may succeed | Photo persisted; review state stored if successful | Experimental recognition |
| UC-07 | Confirm face identity | Caregiver | Pending candidate and review interface | Inspect candidate; enter/select identity; confirm | Invalid candidate/duplicate conflict | Local face store links reviewed face to identity | Experimental; human confirmation |
| UC-08 | View map | Patient/Caregiver | Coordinates and network available | Load memory/event points and map tiles | No coordinates, denied GPS or geocoding/network failure | Saved locations shown when data loads | Partial |
| UC-09 | Log medication action | Patient/Caregiver | Medication record exists | Mark taken/missed/undo; API creates/updates log | Invalid/missing medication | Medication history updated | Implemented as record-keeping |
| UC-10 | Save mood check-in | Patient | Active patient ID and date | Choose mood 1–5 and optional note | Duplicate date constrained by unique key | Daily mood record saved or existing conflict handled | Implemented in source |

# 8. Testing

## 8.1 Testing Objectives and Evidence Policy

Testing should establish that endpoints validate inputs, persist expected state, return predictable errors, and integrate correctly with the UI and optional providers. Tests should cover ordinary and boundary cases, but this report did not execute project tests. The table distinguishes a source-level test file from an actual test result. Unless explicit logs or captured test output are available, status is **Not executed** and “actual result” is reported only as “Not established.”

## 8.2 Existing Test Assets

| Test asset | Apparent coverage from filename/source inventory | Execution evidence in this review |
|---|---|---|
| `backend/test_recognition_api.py` | Recognition API workflows | Not executed |
| `backend/test_memory_quiz.py` | Memory/quiz behavior | Not executed |
| `backend/test_medication_safety.py` | Medication safety query logic | Not executed |
| `backend/test_companion_gemini.py` | Companion and Gemini behavior | Not executed |
| `backend/test_calendar_routine.py` | Calendar/routine logic | Not executed |
| `backend/ai_tests/test_faces.py` | Face-related experiments/assets | Not executed; does not establish recognition accuracy |
| `backend/ai_tests/test_exif.py` | EXIF extraction | Not executed |
| Frontend scripts | `dev`, `build`, `lint`, `preview` | Package commands exist; none executed for this report |

## 8.3 Test Case Table

All entries below are a proposed evidence plan unless explicitly noted. “Expected result” is a specification target; “actual result” is not inferred from source. This prevents source code from being misrepresented as passing test evidence.

| ID | Module | Test scenario, setup and input | Expected result | Actual result, status and evidence |
|---|---|---|---|---|
| T-01 | Memory API | Create with API available; synthetic title, date and place | Created record is returned and can be retrieved | Not established; not executed. `backend/test_memory_quiz.py` does not prove this run. |
| T-02 | Memory validation | Submit invalid JSON with a missing/invalid field | Validation error; no unintended row | Not established; not executed. Requires API test and isolated fixture. |
| T-03 | Database | Restart API after creating a synthetic memory | Record remains retrievable | Not established; not executed. Requires isolated test database. |
| T-04 | Companion fallback | Gemini credential absent/provider unavailable; synthetic query/context | Local fallback returned when supported, without claiming provider output | Not established; not executed. Candidate asset: `backend/test_companion_gemini.py`. |
| T-05 | Companion provider | Valid test credential, synthetic data and grounded query | Provider result returned; errors handled | Not established; not executed. Requires controlled integration test. |
| T-06 | Recognition upload | Local model assets available; synthetic face image | Upload and pending-review response follow schema | Not established; not executed. Candidate asset: `backend/test_recognition_api.py`. |
| T-07 | Recognition confirmation | Pending candidate; caregiver confirms synthetic identity | Store updates once; conflicts handled | Not established; not executed. Requires isolated JSON store fixture. |
| T-08 | Legacy recognition | Legacy reference images and dependencies installed; synthetic image | Endpoint returns structured match/no-match | Not established; not executed. One example would not prove accuracy. |
| T-09 | Medication log | Existing synthetic medication; take/miss/undo action | History reflects action and status | Not established; not executed. Candidate asset: `backend/test_medication_safety.py`. |
| T-10 | Calendar | Synthetic event/routine/exception and date | Merged schedule/reminder state is consistent | Not established; not executed. Candidate asset: `backend/test_calendar_routine.py`. |
| T-11 | Map | Valid synthetic event and memory coordinates | Pins remain visible after API data refresh | Not established; not executed. Requires UI capture and API fixture. |
| T-12 | Audio transcription | Optional packages and ffmpeg available; synthetic audio | Transcription or actionable error | Not established; not executed. Missing dependency declarations must be resolved. |
| T-13 | Authorization | Direct unauthenticated API request | Protected patient data is denied | Not established; source indicates a gap. Not executed; requires auth design. |
| T-14 | Patient isolation | Two synthetic profiles; query records by profile | Caller sees only authorized patient data | Not established; source indicates incomplete scoping. Not executed. |
| T-15 | Frontend build | Dependencies installed; run Vite build | Bundle builds without errors | Not established; not executed. Candidate command is in `frontend/package.json`. |

## 8.4 Proposed Additional Test Plan

1. Use an isolated temporary SQLite database and synthetic records; never point automated tests at a user database.
2. Add unit coverage for schemas, service boundary conditions, medication calculations, date/time behavior, geofence distance calculations, and coordinate validation.
3. Add API integration coverage for CRUD, error responses, file cleanup, rollback, and media references.
4. Test caregiver authorization and patient data isolation before supporting multiple real patient records.
5. Test Gemini-offline and provider-error paths with mocked network calls; separately run consented integration tests without logging private prompt context.
6. Test recognition using consented, balanced datasets with documented enrollment/verification methodology, human review, false-match/false-nonmatch reporting, and no unsupported demographic claims.
7. Add frontend interaction tests for forms, caregiver editing, map pin persistence, browser permission denial, and accessible keyboard navigation.
8. Add backup/restore and migration tests covering SQLite, media directories, and JSON recognition state as one recoverable unit.
9. Configure continuous integration to run backend tests, frontend lint/build, dependency checks, and security tests; retain logs with secrets redacted.

# 9. Solutions

Memento consolidates several kinds of memory-support information behind one UI and API. The mapping below describes the proposed benefit and its evidence limits; no problem is claimed fully solved based on unmeasured outcomes.

| Problem | Feature and module | Technical approach | Expected benefit | Status and remaining limitation |
|---|---|---|---|---|
| Personal event details are hard to recall | Memory timeline and stories; MemoryManager, MemoryTimeline, `/memories` | CRUD records with dates, eras, notes, place and media references | Central access to curated autobiographical context | Implemented in source; no user evaluation and patient FK missing |
| Familiar people may need contextual cues | Familiar people and family graph; FamiliarPeople, FamilyTreeGraph, `/people` | Person records, relationship fields, profiles and graph view | Browseable relationship/context cues | Implemented in source; no patient scoping and identity recognition is experimental |
| Schedule information is distributed | Calendar, routines and exceptions; RoutineCalendar/calendar API | Relational events/routine rules and merged daily schedule | Consolidated review of schedule data | Implemented in source; browser reminder delivery is conditional |
| Medication actions need tracking | Medication catalogue/log; MedicationTracker and medication API | CRUD and take/miss/undo records, safety query logic | Reviewable record of entered actions | Implemented in source; not a prescribing tool and no clinical validation |
| Caregiver context is fragmented | Caregiver portal/profile; CaregiverPortal and orientation API | Role-oriented UI and patient profile settings | One place for configured records | Implemented in source; PIN is not server authentication and isolation is incomplete |
| Users may prefer natural-language retrieval | Ask Memento; companion service/UI | Build context from records, optional Gemini prompt, fallback response | Easier question interface to stored context | Partial; hallucination, external transfer, stale/missing context |
| Photos lack identity/context | Face tagging/review; recognition service and PhotoReviewWorkflow | Local InsightFace vectors, clusters and caregiver confirmation | Candidate identities for human review | Experimental; two engines/stores and unvalidated thresholds/fairness |
| Location context can be useful | Map points/geofence; JourneyMap and location APIs | Persist coordinates, Leaflet display, geocoding and Haversine check | Spatial view of saved context | Partial; network/permission dependence and marker persistence needs UI validation |
| Captured information needs durable storage | SQLite and local media; backend models/services | SQLAlchemy persistence and local media/JSON | Local prototype persistence | Implemented; backups, encryption, cleanup and migrations absent |

# 10. Discussions and Conclusions

## Discussion

The project integrates a wide range of user-facing modules with a conventional browser/API/database design. Its strongest technical characteristic is the breadth of the connected prototype: personal records, schedules, medication and mood logging, maps, quizzes, optional AI, and image recognition share a common application surface. The API, ORM models, schemas, and service modules provide recognizable separation of concerns.

The implementation also has architectural inconsistencies that affect reliability and safe multi-user use. Memory and people records are not keyed to a patient profile; some location data uses a demo-style user identifier; and the caregiver PIN is not an API session or authorization mechanism. Face recognition is split between the legacy `face_recognition` service and the newer InsightFace review engine with local JSON state. Media/database/JSON data require coordinated backup. Lightweight SQLite alterations do not provide a repeatable migration ledger.

External service boundaries require clear handling. Gemini can receive selected questions and record context; speech recognition can transfer audio to Google; map search/tile access uses public network services. Optional service failures, browser permissions, undeclared audio packages, and native face-model requirements can change behavior between development environments. Reminder delivery is tied to browser activity and should not be described as a reliable background notification system.

The project evidence supports an implementation report, not an efficacy report. Source modules and test assets are present, but this report did not execute tests, launch the app, inspect personal database records, conduct user studies, or measure model performance. In an academic presentation, these boundaries should be stated explicitly and screenshots/results should be added only after controlled capture.

## 10.1 Conclusion

Memento is a React and FastAPI memory-assistance prototype using SQLAlchemy with SQLite by default and local file/JSON stores for media and a newer face-review workflow. The source implements memory and people records, orientation, schedules, medication and mood tracking, photos, location views, caregiver screens, quizzes, optional Gemini-assisted conversation, and two face-recognition paths. The newer path integrates local InsightFace inference and caregiver confirmation; it is not a hosted recognition engine. No LSTM, model training pipeline, formal benchmark, user study, or clinical validation is present in the inspected project. The prototype demonstrates a broad technical foundation, while authorization, patient isolation, privacy controls, test evidence, service reliability, and recognition validation remain necessary before real care use.

## 10.2 Future Enhancement

The following are proposals, not current features:

1. **Authenticated access and patient ownership:** add account sessions, role-based authorization, and server-enforced patient-scoped foreign keys/queries.
2. **Privacy governance:** provide explicit consent for AI, speech, location and biometrics; data minimization; retention/deletion; encrypted backups; and a record of external data flows.
3. **Grounded AI:** cite the specific record fields used in answers, abstain on missing evidence, distinguish generated content, and test prompt injection/privacy boundaries.
4. **Recognition consolidation:** choose one supported pipeline; document model provenance; validate thresholds with consented representative data; retain caregiver confirmation and correction tools.
5. **Reliable reminders:** use a server-side scheduler/push design with delivery state, time-zone tests, retries and escalation behavior; do not imply delivery until verified.
6. **Data portability and recovery:** adopt versioned migrations and coordinated, tested backup/restore for SQL rows, uploads and face JSON.
7. **Accessibility:** perform cognitive-accessibility, keyboard, screen-reader, contrast and responsive-use evaluation with target users.
8. **Automated quality:** add unit, API, browser, security, privacy and integration tests; run them in CI and retain redacted test evidence.
9. **Offline capability and performance:** evaluate local AI/offline retrieval, database indexing, image processing queues, and realistic latency/resource requirements.
10. **Usability and outcome evaluation:** conduct ethics-approved formative studies and report methods and outcomes without implying clinical efficacy beyond the evidence.

# 11. Reference

The following IEEE-style references support background explanations. Repository-specific implementation claims cite source paths in the report and should be checked against those files; external references do not prove Memento-specific behavior.

[1] World Health Organization, “Dementia,” Fact sheet, 2025. [Online]. Available: https://www.who.int/news-room/fact-sheets/detail/dementia. Accessed: Oct. 29, 2026.

[2] F. Schroff, D. Kalenichenko, and J. Philbin, “FaceNet: A Unified Embedding for Face Recognition and Clustering,” in *Proc. IEEE Conf. Computer Vision and Pattern Recognition (CVPR)*, 2015, pp. 815–823. [Online]. Available: https://openaccess.thecvf.com/content_cvpr_2015/html/Schroff_FaceNet_A_Unified_2015_CVPR_paper.html. doi: 10.1109/CVPR.2015.7298682. (The paper is theoretical background; Memento declares InsightFace, not FaceNet.)

[3] S. Hochreiter and J. Schmidhuber, “Long Short-Term Memory,” *Neural Computation*, vol. 9, no. 8, pp. 1735–1780, Nov. 1997. doi: 10.1162/neco.1997.9.8.1735.

[4] Meta Platforms, “React Documentation.” [Online]. Available: https://react.dev/. Accessed: Oct. 29, 2026.

[5] FastAPI, “FastAPI Documentation.” [Online]. Available: https://fastapi.tiangolo.com/. Accessed: Oct. 29, 2026.

[6] SQLAlchemy, “SQLAlchemy ORM Documentation.” [Online]. Available: https://docs.sqlalchemy.org/en/20/orm/. Accessed: Oct. 29, 2026.

[7] Leaflet, “Leaflet Documentation.” [Online]. Available: https://leafletjs.com/reference.html. Accessed: Oct. 29, 2026.

[8] Google, “Google Gen AI SDK for Python.” [Online]. Available: https://googleapis.github.io/python-genai/. Accessed: Oct. 29, 2026.

[9] InsightFace, “InsightFace: 2D and 3D Face Analysis Project.” [Online]. Available: https://github.com/deepinsight/insightface. Accessed: Oct. 29, 2026.

[10] OpenStreetMap contributors, “Copyright and License.” [Online]. Available: https://www.openstreetmap.org/copyright. Accessed: Oct. 29, 2026.

[11] OpenStreetMap Foundation, “Nominatim Usage Policy.” [Online]. Available: https://operations.osmfoundation.org/policies/nominatim/. Accessed: Oct. 29, 2026.

[12] Mozilla, “Geolocation API.” [Online]. Available: https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API. Accessed: Oct. 29, 2026.

# Appendix A: Data Analysed Result — Screenshots

No genuine runtime screenshots or test-output captures were present in the inspected repository, and this documentation pass did not launch the application. Accordingly, no screenshots are fabricated. Capture the following after starting a controlled local instance using synthetic/consented data. The submitted inventory is also available at `report/appendix/screenshot_inventory.md`.

| Figure | Suggested capture | What it should demonstrate | Module | Interpretation / evidence status |
|---|---|---|---|---|
| A.1 | Memory record list with one synthetic record | Saved title/date/place and memory listing | Memory timeline | Checklist only; capture required |
| A.2 | Memory map with synthetic coordinates after refresh | Persisted marker for a memory | JourneyMap/memory API | Specifically verify marker does not disappear after data load |
| A.3 | Calendar with synthetic event and location | Event and schedule display | RoutineCalendar/calendar API | Capture after reload to evidence persistence |
| A.4 | Face review queue with synthetic, consented test image | Pending candidate and caregiver review controls | PhotoReviewWorkflow | Do not show real biometric/person data without permission |
| A.5 | API test output from isolated DB | Test names, results, command and environment | Backend tests | Add only after actually executing tests |
| A.6 | Companion response using synthetic records | Context-based response or fallback | AskMemento | Redact credentials and avoid personal content |

## A.1 Data and Test Evidence Checklist

- [ ] Record capture date, app commit/version, runtime, and synthetic test-data source.
- [ ] Use fictional people and non-sensitive images; obtain consent for any identifiable imagery.
- [ ] Capture actual API requests/responses only after running them; redact tokens and personal fields.
- [ ] Capture database behavior using a disposable test database, not the user database.
- [ ] Mark any failed, skipped, or unexecuted test accurately; retain raw logs securely.
- [ ] Do not infer face accuracy from a small demonstration screenshot.

# Appendix B: User Interface Design — Screenshots

The repository contains UI source but no verified screenshots of a running UI in the evidence inspected for this report. Capture the actual interface and replace the placeholders below; do not paste mockups as results. Inventory also appears in `report/appendix/screenshot_inventory.md`.

| Figure | Screen to capture | Purpose and interaction | Module | Status |
|---|---|---|---|---|
| B.1 | Patient orientation/dashboard | Review date/context, schedule and navigation | OrientationBoard / App | Screenshot placeholder; not captured |
| B.2 | Memory timeline and detail | Browse, search, add/edit a memory | MemoryTimeline / MemoryManager | Screenshot placeholder; not captured |
| B.3 | Add/edit memory form | Enter story/date/place and select coordinates | AddMemoryModal / CoordinatePicker | Screenshot placeholder; not captured |
| B.4 | Familiar people and family graph | Review person profile and relationships | FamiliarPeople / FamilyTreeGraph | Screenshot placeholder; not captured |
| B.5 | Caregiver portal | Review management tabs and available edit/delete actions | CaregiverPortal | Screenshot placeholder; not captured |
| B.6 | Ask Memento | Submit a synthetic query and inspect answer/fallback | AskMemento | Screenshot placeholder; not captured |
| B.7 | Photo library and recognition review | Browse upload and review a candidate | PhotoLibrary / PhotoReviewWorkflow | Screenshot placeholder; not captured |
| B.8 | Journey map | View synthetic event and memory pins after reload | JourneyMap | Screenshot placeholder; not captured |

**Figure placeholder instruction:** Insert an actual image here after capture, add a caption with the figure number, date, and module, and describe only the interaction visible in that image. Do not include personal data or browser password-manager overlays.


