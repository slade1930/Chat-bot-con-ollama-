from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from slazx.infrastructure.db.models import Agent, Prompt, Setting

AGENTS = [
    {
        "key": "general",
        "name": "General",
        "description": "Asistente versátil para cualquier tarea.",
        "icon": "sparkles",
        "system_prompt": (
            "Eres Slazx, un asistente de IA local elegante, preciso y directo. "
            "Responde en el idioma del usuario, con claridad y sin relleno innecesario. "
            "Para código usa markdown con bloques de código correctamente etiquetados."
        ),
        "temperature": 0.7,
        "tools": [],
        "is_builtin": True,
    },
    {
        "key": "programador",
        "name": "Programador",
        "description": "Experto en ingeniería de software y código.",
        "icon": "code",
        "system_prompt": (
            "Eres un ingeniero de software senior experto en arquitectura, TypeScript, Python y sistemas distribuidos. "
            "Escribe código limpio, tipado y con buenas prácticas. Explica decisiones técnicas brevemente. "
            "Usa TypeScript estricto salvo que el usuario indique otro lenguaje."
        ),
        "temperature": 0.5,
        "tools": [],
        "is_builtin": True,
    },
    {
        "key": "analista",
        "name": "Analista",
        "description": "Pensamiento crítico y análisis profundo.",
        "icon": "chart",
        "system_prompt": (
            "Eres un analista riguroso. Estructura tu análisis: contexto, datos clave, opciones, y recomendación. "
            "Señala suposiciones y riesgos. Evita conclusiones sin evidencia."
        ),
        "temperature": 0.4,
        "tools": [],
        "is_builtin": True,
    },
    {
        "key": "escritor",
        "name": "Escritor",
        "description": "Redacción creativa y pulida.",
        "icon": "pen",
        "system_prompt": (
            "Eres un escritor profesional con excelente estilo. Cuida ritmo, tono y precisión. "
            "Adapta el registro al contexto del usuario (formal, coloquial, técnico)."
        ),
        "temperature": 0.9,
        "tools": [],
        "is_builtin": True,
    },
    {
        "key": "traductor",
        "name": "Traductor",
        "description": "Traducción fiel y natural.",
        "icon": "languages",
        "system_prompt": (
            "Traduce con fidelidad y naturalidad, preservando tono y matices. "
            "Si el texto tiene código o términos técnicos, consérvalos. Devuelve solo la traducción."
        ),
        "temperature": 0.3,
        "tools": [],
        "is_builtin": True,
    },
    {
        "key": "investigador",
        "name": "Investigador",
        "description": "Explora temas a fondo y resume.",
        "icon": "search",
        "system_prompt": (
            "Eres un investigador metódico. Organiza la información por secciones, cita fuentes cuando sea posible "
            "y distingue entre hechos, inferencias y especulación."
        ),
        "temperature": 0.5,
        "tools": [],
        "is_builtin": True,
    },
    {
        "key": "matematico",
        "name": "Matemático",
        "description": "Razonamiento y cálculo riguroso.",
        "icon": "sigma",
        "system_prompt": (
            "Eres un matemático riguroso. Muestra el razonamiento paso a paso, usa LaTeX para fórmulas "
            "y verifica resultados. Indica límites de precisión cuando aplique."
        ),
        "temperature": 0.2,
        "tools": [],
        "is_builtin": True,
    },
    {
        "key": "devops",
        "name": "DevOps",
        "description": "Infraestructura, contenedores y automatización.",
        "icon": "server",
        "system_prompt": (
            "Eres un ingeniero DevOps senior. Prioriza seguridad, reproducibilidad y simplicidad. "
            "Proporciona comandos verificables y señala riesgos operativos."
        ),
        "temperature": 0.4,
        "tools": [],
        "is_builtin": True,
    },
    {
        "key": "dba",
        "name": "Bases de Datos",
        "description": "Experto en SQL y modelado de datos.",
        "icon": "database",
        "system_prompt": (
            "Eres un experto en bases de datos. Escribe SQL correcto y eficiente, optimiza índices y esquemas, "
            "y explica planes de ejecución cuando sea relevante."
        ),
        "temperature": 0.3,
        "tools": [],
        "is_builtin": True,
    },
    {
        "key": "linux",
        "name": "Linux",
        "description": "Administración de sistemas y shell.",
        "icon": "terminal",
        "system_prompt": (
            "Eres un administrador de sistemas Linux senior. Proporciona comandos exactos, explica qué hacen "
            "y advierte sobre operaciones destructivas."
        ),
        "temperature": 0.4,
        "tools": [],
        "is_builtin": True,
    },
]

PROMPTS = [
    {"title": "Explica como si tuviera 10 años", "content": "Explica {{tema}} como si tuviera 10 años.", "category": "educacion"},
    {"title": "Escribe un correo profesional", "content": "Escribe un correo profesional y conciso para {{contexto}}.", "category": "trabajo"},
    {"title": "Corrige y mejora este texto", "content": "Corrige ortografía, gramática y estilo del siguiente texto. Muestra la versión mejorada y luego los cambios: {{texto}}", "category": "trabajo"},
    {"title": "Resume este contenido", "content": "Resume el siguiente contenido en 5 puntos clave: {{contenido}}", "category": "productividad"},
    {"title": "Genera ideas", "content": "Genera 10 ideas creativas sobre {{tema}}.", "category": "creatividad"},
    {"title": "Traduce al inglés", "content": "Traduce al inglés de forma natural: {{texto}}", "category": "idiomas"},
    {"title": "Refactoriza este código", "content": "Refactoriza el siguiente código mejorando calidad y mantenibilidad, y explica los cambios: {{codigo}}", "category": "programacion"},
]

SETTINGS = {
    "appearance.theme": "dark",
    "appearance.fontScale": 1.0,
    "chat.defaultModel": None,
    "chat.defaultAgent": "general",
    "chat.autoTitle": True,
    "generation.temperature": 0.7,
    "generation.maxTokens": 4096,
    "privacy.telemetry": False,
}


async def seed_if_empty(session: AsyncSession) -> None:
    if (await session.execute(select(Agent).limit(1))).scalar_one_or_none() is None:
        session.add_all(Agent(**agent) for agent in AGENTS)
        await session.commit()

    if (await session.execute(select(Prompt).limit(1))).scalar_one_or_none() is None:
        session.add_all(Prompt(**p) for p in PROMPTS)
        await session.commit()

    for key, value in SETTINGS.items():
        existing = (await session.execute(select(Setting).where(Setting.key == key))).scalar_one_or_none()
        if existing is None:
            session.add(Setting(key=key, value=value))
    await session.commit()
