"""
术语库 / 自定义词典 API
"""
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from database import get_db
from models import Glossary

router = APIRouter(prefix="/api/glossary", tags=["glossary"])


class GlossaryItem(BaseModel):
    id: int
    term: str
    translation: str
    note: Optional[str]

    class Config:
        from_attributes = True


class CreateGlossaryRequest(BaseModel):
    term: str
    translation: str
    note: Optional[str] = None


@router.get("", response_model=List[GlossaryItem])
async def get_glossary(db: AsyncSession = Depends(get_db)):
    """获取所有术语"""
    result = await db.execute(select(Glossary).order_by(Glossary.term))
    items = result.scalars().all()
    return [
        GlossaryItem(
            id=item.id,
            term=item.term,
            translation=item.translation,
            note=item.note,
        )
        for item in items
    ]


@router.post("", response_model=GlossaryItem)
async def add_glossary(
    req: CreateGlossaryRequest, db: AsyncSession = Depends(get_db)
):
    """添加术语"""
    # 检查是否已存在
    result = await db.execute(
        select(Glossary).where(Glossary.term == req.term)
    )
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="该术语已存在")

    item = Glossary(
        term=req.term,
        translation=req.translation,
        note=req.note,
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return GlossaryItem(
        id=item.id,
        term=item.term,
        translation=item.translation,
        note=item.note,
    )


@router.delete("/{glossary_id}")
async def delete_glossary(glossary_id: int, db: AsyncSession = Depends(get_db)):
    """删除术语"""
    result = await db.execute(
        select(Glossary).where(Glossary.id == glossary_id)
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="术语不存在")

    await db.delete(item)
    await db.commit()
    return {"message": "删除成功"}
