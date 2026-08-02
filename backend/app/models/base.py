from typing import Annotated, Any
from bson import ObjectId
from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, PlainSerializer, WithJsonSchema

def validate_object_id(v: Any) -> ObjectId:
    """Validator to check if the value is a valid MongoDB ObjectId."""
    if isinstance(v, ObjectId):
        return v
    if isinstance(v, str) and ObjectId.is_valid(v):
        return ObjectId(v)
    raise ValueError("Invalid ObjectId format")

# PyObjectId type:
# 1. BeforeValidator transforms input string to BSON ObjectId
# 2. PlainSerializer converts BSON ObjectId back to string for JSON serialization
# 3. WithJsonSchema declares this type as a string format in the OpenAPI definition
PyObjectId = Annotated[
    ObjectId,
    BeforeValidator(validate_object_id),
    PlainSerializer(lambda v: str(v), return_type=str),
    WithJsonSchema({"type": "string", "example": "65b26bf3d74c0c1b7a2d3c90"})
]

class MongoBaseModel(BaseModel):
    """
    Base model for MongoDB documents that automatically maps Pydantic aliases.
    E.g. allows querying by id while it maps to _id in MongoDB, and vice versa.
    """
    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
        json_encoders={ObjectId: str}
    )
