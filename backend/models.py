"""
ORM 模型定义
"""
from datetime import datetime

from sqlalchemy import Column, Integer, String, DateTime, Text

from database import Base


class Translation(Base):
    """翻译历史记录"""
    __tablename__ = "translations"

    id = Column(Integer, primary_key=True, index=True)
    source_text = Column(Text, nullable=False)
    result_text = Column(Text, nullable=False)
    source_lang = Column(String(50), nullable=False)
    target_lang = Column(String(50), nullable=False)
    model = Column(String(100), default="deepseek-chat")
    tokens_used = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class Glossary(Base):
    """术语库 / 自定义词典"""
    __tablename__ = "glossary"

    id = Column(Integer, primary_key=True, index=True)
    term = Column(String(255), nullable=False, index=True)
    translation = Column(String(255), nullable=False)
    note = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
