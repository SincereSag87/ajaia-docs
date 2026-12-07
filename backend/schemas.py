from pydantic import BaseModel


class DocumentCreate(BaseModel):
    title: str
    owner_id: int
    content_html: str = ""


class DocumentUpdate(BaseModel):
    title: str | None = None
    content_html: str | None = None


class ShareCreate(BaseModel):
    user_id: int


class UserResponse(BaseModel):
    id: int
    name: str
    email: str

    class Config:
        from_attributes = True


class DocumentResponse(BaseModel):
    id: int
    title: str
    content_html: str
    owner_id: int

    class Config:
        from_attributes = True