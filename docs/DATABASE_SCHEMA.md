# Database schema (MongoDB / Mongoose)

Database: `pawsonhold`. Four collections.

```
 users 1 ──── 0..1 pets          (an owner has one pet profile)
 users 1 ──── * matches * ──── 1 users     (owner side and caregiver side)
 matches 1 ──── * messages
```

## users
| Field | Type | Notes |
|---|---|---|
| _id | ObjectId | primary key |
| role | String | `owner` or `caregiver` |
| fullName | String | 2-80 chars |
| email | String | unique, lower-case, university domain only |
| phone | String | shown only after a mutual match |
| passwordHash | String | bcrypt hash |
| photo | String | `/uploads/<random>.jpg`, optional |
| availFrom, availTo | Date | caregivers only |
| homeType | String | hostel room, apartment, house with yard, other (caregivers) |
| experienceYears | Number | 0-60 (caregivers) |
| preferredPetTypes | [String] | dog, cat, rabbit, turtle, parrot (caregivers) |
| createdAt, updatedAt | Date | automatic |

## pets
| Field | Type | Notes |
|---|---|---|
| _id | ObjectId | |
| owner | ObjectId -> users | unique (one pet per owner) |
| name | String | |
| type | String | dog, cat, rabbit, turtle, parrot |
| age | Number | years, 0-60 |
| dateFrom, dateTo | Date | when care is needed; index on (type, dateFrom, dateTo) |
| diet, medicalNotes, behaviourNotes | String | optional |
| photo | String | optional |

## matches
| Field | Type | Notes |
|---|---|---|
| owner | ObjectId -> users | |
| caregiver | ObjectId -> users | unique together with owner |
| pet | ObjectId -> pets | |
| ownerSelected, caregiverSelected | Boolean | a **mutual match** = both true |

## messages
| Field | Type | Notes |
|---|---|---|
| match | ObjectId -> matches | indexed |
| sender | ObjectId -> users | |
| text | String | 1-500 chars |
| createdAt | Date | |
