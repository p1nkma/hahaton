FROM python:3.11-slim

WORKDIR /app
COPY run.py start.sh requirements.txt README_DEPLOY.txt ./
COPY backend ./backend
COPY app_web ./app_web
COPY data ./data
COPY db ./db

RUN python3 backend/db.py

ENV HOST=0.0.0.0
EXPOSE 8080

CMD ["sh", "-c", "python3 run.py --host 0.0.0.0 --port ${PORT:-8080}"]
