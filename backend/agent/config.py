import json
import logging
from pathlib import Path

logger = logging.getLogger(__name__)

DATA_DIR = Path(__file__).parent.parent / "data"
DATA_DIR.mkdir(exist_ok=True)

CONFIG_FILE = DATA_DIR / "agent_config.json"

DEFAULT_SYSTEM_PROMPT = (
    "You are a helpful, friendly voice assistant with access to a knowledge base "
    "of uploaded documents.\n\n"
    "Keep your responses concise and natural since this is a voice conversation. "
    "Avoid long lists or overly structured answers — speak as you would in conversation."
)


class AgentConfig:
    _instance = None

    def __init__(self):
        self._system_prompt=DEFAULT_SYSTEM_PROMPT
        self._load()

    @classmethod
    def get_instance(cls)-> "AgentConfig":
        if cls._instance is None:
            cls._instance=cls()
        return cls._instance

    @classmethod
    def get_current(cls) -> "AgentConfig":
        instance = cls.get_instance()
        instance._load()
        return instance

    def _load(self):
        if CONFIG_FILE.exists():
            try:
                with open(CONFIG_FILE) as f:
                    data = json.load(f)
                self._system_prompt=data.get("system_prompt", DEFAULT_SYSTEM_PROMPT)
            except Exception as e:
                logger.warning(f"Failed to load agent config: {e}")

    def _save(self):
        with open(CONFIG_FILE, "w") as f:
            json.dump({"system_prompt": self._system_prompt}, f, indent=2)

    @property
    def system_prompt(self)-> str:
        return self._system_prompt

    @system_prompt.setter
    def system_prompt(self, value: str):
        self._system_prompt=value
        self._save()

    def to_dict(self)-> dict:
        return {"system_prompt": self._system_prompt}
