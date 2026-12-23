# What this demo does not do

Not for real patients. Real data needs a consent and privacy review first.

## Clinical

- Nobody watches values as they arrive and nobody is alerted. The app gives no advice.
- Number fields have no range check: the clinic contract sends none, so an implausible value is accepted.
- Yes/no and choice answers are downloaded as Observations, because the contract sends no record type.
- History holds what the patient sent, at most the newest 500 per pull. A clinic correction does not change it;
  a struck-out value is marked.

## Sync

- Unsent values are retried when the patient saves, opens the app or presses Send now. Nothing retries on a timer.
- The clinic link lasts 12 hours. After that the patient signs in again.
- The app needs a connection to the PHR server. There is no offline entry in the browser.

## Accounts and security

- No password reset or change, and no way to close an account.
- Five wrong passwords lock a PHR account for 15 minutes. The PHR has no other rate limit.
- Clinical tables are not encrypted by the app. Use disk encryption on the database server.
- No independent security test.

## Screens

- English only. Checked in headless Chromium at 360 px, not on a real phone or with a screen reader.
- The download includes only values the clinic has.

## Not tried

The HTTPS proxy, a second machine, large data or many users. Restore was tried once, on one machine.
