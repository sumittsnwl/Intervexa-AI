from fastapi.security import HTTPBearer

# Security schemas definition
# HTTPBearer allows extracting the token from 'Authorization: Bearer <JWT>' header.
security_scheme = HTTPBearer(
    scheme_name="BearerAuth",
    description="Firebase JWT/ID token. Format: Bearer <token>",
    auto_error=True
)
