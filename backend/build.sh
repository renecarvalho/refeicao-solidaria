#!/usr/bin/env bash
# Comando de build do Render: instala dependências, reúne os estáticos e migra o banco.
set -o errexit

pip install -r requirements.txt
python manage.py collectstatic --noinput
python manage.py migrate
