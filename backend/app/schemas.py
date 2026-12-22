from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

Password = Annotated[str, Field(min_length=4, max_length=64)]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Content = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]
Nickname = Annotated[str, StringConstraints(strip_whitespace=True, max_length=20)]


class PostCreate(BaseModel):
    nickname: Nickname = ""
    password: Password
    title: Title
    content: Content


class PostUpdate(BaseModel):
    password: Password
    title: Title
    content: Content


class PostPassword(BaseModel):
    password: Password
