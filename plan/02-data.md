# Data and sync

The PHR has its own database. It never connects to the EMR database.

- Clinical tables use the same columns as the EMR and the analytics apps
  ([EMR data model](https://github.com/avi33tbtt/Vibe-Rounds-Contextual-EMR/blob/main/plan/02-data.md)), with a FHIR R4 resource in `json_content`.
- PHR tables add: accounts, EMR link, assigned tasks, form versions, outbox, audit.
- Sync uses the [EMR patient API](https://github.com/avi33tbtt/Vibe-Rounds-Contextual-EMR/blob/main/plan/06-patient-api.md), the contract. Change it there first.
- The PHR calls the EMR; the EMR does not call the PHR.
- A value is saved in the PHR first, then sent from an outbox with a stable id. Retries do not duplicate.
- A value the EMR rejects stays visible to the patient as not sent.
- History pulls the patient's own entries, including ones made through CIP.
