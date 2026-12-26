# Design

Store the expiry as a UTC time next to the address. Check it when the code is opened.

Expired links are kept, not deleted, so their codes are never issued again (LNK-05). Whether a background job should remove them later is the open question of ADR 0003, which is not written yet.
