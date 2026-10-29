# Screenshot and Evidence Inventory

**Review status:** No genuine screenshots of a running application and no captured test output were available during this documentation pass. The repository includes UI source and test modules, but the application and tests were not run to create evidence. Do not substitute mockups, synthetic diagrams, or source code for runtime result screenshots.

## Appendix A — Data and Test Results

| Identifier | Capture request | Module | Evidence state |
|---|---|---|---|
| A.1 | Synthetic memory record after save and reload | Memory timeline/API | Not captured |
| A.2 | Memory-coordinate map marker after initial render and refresh | Journey map/memory API | Not captured; validate marker persistence |
| A.3 | Synthetic event with place label and coordinates | Calendar/map | Not captured |
| A.4 | Synthetic face candidate in review workflow | Photo review/recognition | Not captured; use consented image only |
| A.5 | Actual backend test command/output with environment noted | Backend test suite | Not executed |
| A.6 | Companion answer/fallback using fictional records | Ask Memento | Not captured |

## Appendix B — UI Screens

| Identifier | Capture request | Module | Evidence state |
|---|---|---|---|
| B.1 | Patient orientation/dashboard | OrientationBoard / app shell | Not captured |
| B.2 | Memory timeline and details | MemoryTimeline | Not captured |
| B.3 | Memory add/edit with map coordinate selection | AddMemoryModal / CoordinatePicker | Not captured |
| B.4 | Familiar people and family graph | FamiliarPeople / FamilyTreeGraph | Not captured |
| B.5 | Caregiver portal | CaregiverPortal | Not captured |
| B.6 | Ask Memento question screen | AskMemento | Not captured |
| B.7 | Photo library and recognition review | PhotoLibrary / PhotoReviewWorkflow | Not captured |
| B.8 | Map showing event and memory points | JourneyMap | Not captured |

## Capture Protocol

1. Use fictional records in an isolated local database.
2. Note app revision/date, browser, and relevant runtime configuration.
3. Capture actual application screens; avoid browser saved-password overlays, credentials, and personal data.
4. For map behavior, capture initial loading and the fully settled view after API data has loaded.
5. Record test results only after running the exact test and preserving the output.
6. Obtain consent for identifiable people and biometric images; redact any private fields.
