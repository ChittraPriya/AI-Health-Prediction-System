"""Flask application factory."""

import logging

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

    return app
