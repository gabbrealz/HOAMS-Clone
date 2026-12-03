from rest_framework import status
from rest_framework.exceptions import APIException


class PropertyConflict(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "This action conflicts with the current state of the property."
    default_code = "property_conflict"
