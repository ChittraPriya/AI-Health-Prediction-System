"""Flask application factory."""

import logging
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask


def create_app(config_overrides: dict | None = None) -> Flask:
    load_dotenv()
    from .config import Config  # imported after load_dotenv so .env values apply

    app = Flask(__name__)
    app.config.from_object(Config)
    if config_overrides:
        app.config.update(config_overrides)

    logging.basicConfig(level=logging.INFO)

    from .db import init_db
    init_db(app)

    from .api import api_bp
    from .views import views_bp
    app.register_blueprint(views_bp)
    app.register_blueprint(api_bp, url_prefix="/api")

    @app.url_defaults
    def version_static_files(endpoint: str, values: dict) -> None:
        """Add ?v=<last-modified time> to static URLs, so browsers fetch a
        changed CSS/JS file immediately instead of showing a cached copy."""
        if endpoint == "static" and "filename" in values:
            path = Path(app.static_folder) / values["filename"]
            if path.is_file():
                values["v"] = int(path.stat().st_mtime)

    return app
