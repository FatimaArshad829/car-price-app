from typing import Literal, Optional

from pydantic import BaseModel, Field


class CarIn(BaseModel):
    """Car details the website sends to POST /predict."""
    model: Literal["Alto", "City IVTEC", "Civic", "Corolla GLI", "Cultus VXR", "Mehran VXR"]
    year: int = Field(ge=2005, le=2018, description="Model year, 2005-2018")
    km: int = Field(ge=1000, le=300000, description="Mileage in km, 1,000-300,000")
    fuel: Literal["Petrol", "CNG"]


class PredictionOut(BaseModel):
    estimate: int                     # PKR
    estimate_lakh: float
    currency: str = "PKR"
    range_low: int
    range_high: int
    typical_error_lakh: float         # test MAE from Lab 06
    warning: Optional[str] = None
