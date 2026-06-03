"""
翻译历史记录 API
"""
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import desc
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from database import get_db
from models import Translation

router = APIRouter(prefix="/api/history", tags=["history"])


class HistoryItem(BaseModel):
    id: int
    source_text: str
    result_text: str
    source_lang: str
    target_lang: str
    model: str
    created_at: str

    class Config:
        from_attributes = True


@router.get("", response_model=List[HistoryItem])
async def get_history(db: AsyncSession = Depends(get_db)):
    """获取最近 20 条翻译历史"""
    result = await db.execute(
        select(Translation).order_by(desc(Translation.created_at)).limit(20)
    )
    items = result.scalars().all()
    return [
        HistoryItem(
            id=item.id,
            source_text=item.source_text,
            result_text=item.result_text,
            source_lang=item.source_lang,
            target_lang=item.target_lang,
            model=item.model,
            created_at=item.created_at.isoformat() if item.created_at else "",
        )
        for item in items
    ]


@router.delete("/{history_id}")
async def delete_history(history_id: int, db: AsyncSession = Depends(get_db)):
    """删除单条历史记录"""
    result = await db.execute(
        select(Translation).where(Translation.id == history_id)
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="记录不存在")

    await db.delete(item)
    await db.commit()
    return {"message": "删除成功"}
