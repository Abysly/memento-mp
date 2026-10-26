from pydantic import BaseModel
from typing import Optional, List

class RoutineItem(BaseModel):
    id: int
    time_str: str
    title: str
    description: Optional[str] = None
    completed: bool
    order: int

    class Config:
        from_attributes = True

class RoutineUpdate(BaseModel):
    completed: bool

class PatientProfileBase(BaseModel):
    full_name: str
    preferred_name: Optional[str] = None
    gender: Optional[str] = None
    date_of_birth: Optional[str] = None
    age: Optional[int] = None
    home_address: Optional[str] = None
    room_details: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    emergency_contact_relation: Optional[str] = None
    caregiver_note: Optional[str] = None
    avatar_url: Optional[str] = None
    diagnosis_stage: Optional[str] = None
    enabled_features: Optional[str] = None

class PatientProfileCreate(PatientProfileBase):
    caregiver_pin: str
    is_active: Optional[bool] = False

class CaregiverPinVerify(BaseModel):
    pin: str

class CaregiverPinSetup(BaseModel):
    new_pin: str

class CaregiverPinChange(BaseModel):
    current_pin: str
    new_pin: str

class PatientProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    preferred_name: Optional[str] = None
    gender: Optional[str] = None
    date_of_birth: Optional[str] = None
    age: Optional[int] = None
    home_address: Optional[str] = None
    room_details: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    emergency_contact_relation: Optional[str] = None
    caregiver_note: Optional[str] = None
    avatar_url: Optional[str] = None
    diagnosis_stage: Optional[str] = None
    is_active: Optional[bool] = None
    enabled_features: Optional[str] = None

class PatientProfileResponse(PatientProfileBase):
    id: int
    is_active: bool

    class Config:
        from_attributes = True

class OrientationResponse(BaseModel):
    id: Optional[int] = None
    patient_name: Optional[str] = None
    preferred_name: Optional[str] = None
    gender: Optional[str] = None
    date_of_birth: Optional[str] = None
    age: Optional[int] = None
    avatar_url: Optional[str] = None
    home_address: Optional[str] = None
    room_details: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    emergency_contact_relation: Optional[str] = None
    caregiver_note: Optional[str] = None
    diagnosis_stage: Optional[str] = None
    is_active: Optional[bool] = False
    enabled_features: Optional[str] = None
    caregiver_pin_configured: bool = False
    date_display: str
    time_display: str
    day_of_week: str
    time_of_day: str
    routines: List[RoutineItem]
