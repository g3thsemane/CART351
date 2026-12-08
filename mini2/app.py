import json
import os
from datetime import datetime, time, timedelta, timezone
from functools import lru_cache
from pathlib import Path
from unicodedata import normalize
from zoneinfo import ZoneInfo

import click
from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request
from pymongo import MongoClient
from pymongo.errors import ConfigurationError, PyMongoError

PROJECT_DIR = Path(__file__).resolve().parent
TORONTO = ZoneInfo("America/Toronto")
PERIOD_DAYS = {"today": 1, "last-7-days": 7}
load_dotenv(PROJECT_DIR / ".env")

app = Flask(__name__)


#reuse the MongoDB client across requests.
@lru_cache(maxsize=1)
def mongo_client():
    uri = os.getenv("MONGODB_URI")
    if not uri:
        raise ConfigurationError("MONGODB_URI is missing.")
    return MongoClient(uri, connect=False, timeoutMS=5000)


def submissions():
    return mongo_client().topographical_life.submissions

#normalize the word to NFC and casefold it for consistent comparison.
def normalize_word(word):
    return normalize("NFC", word.casefold())

#original json peaks/words
def original_peaks():
    with (PROJECT_DIR / "responses.json").open(encoding="utf-8") as file:
        words = json.load(file)

    peaks = {}
    for word in words:
        key = normalize_word(word)

        if key not in peaks:
            peaks[key] = {
                "word": word,
                "normalized_word": key,
                "count": 0,
            }

        peaks[key]["count"] += 1

    return peaks

#get the date bounds for the specified period in Toronto time, and convert to UTC for mongo queries.
def date_bounds(period, now):
    today = now.astimezone(TORONTO).date()
    first_day = today - timedelta(days=PERIOD_DAYS[period] - 1)
    next_day = today + timedelta(days=1)
    return (
        datetime.combine(first_day, time.min, TORONTO).astimezone(timezone.utc),
        datetime.combine(next_day, time.min, TORONTO).astimezone(timezone.utc),
    )


@app.route("/")
def index():
    return render_template("index.html")

#sending with post. Indications if it worked
@app.route("/submit", methods=["POST"])
def submit_response():
    data = request.get_json(silent=True)
    word = data.get("word") if isinstance(data, dict) else None
    if not isinstance(word, str) or len(word.split()) != 1:
        return jsonify({"message": "Please enter a single word."}), 400

    word = word.strip()
    try:
        submissions().insert_one({
            "word": word,
            "normalized_word": normalize_word(word),
            "submitted_at": datetime.now(timezone.utc),
        })
    except PyMongoError as error:
        app.logger.warning("MongoDB submission failed (%s)", type(error).__name__)
        return jsonify({"message": "Your response could not be saved. Please try again."}), 503

    return jsonify({"message": "Your response has been saved!"})

#Get words, defaults to all, but can be changed to today or last-7-days. Returns a json of the words and their counts.
#for each word, it returns the original spelling, the normalized spelling, the count, and the terrain word
@app.route("/getWord")
def get_word():
    period = request.args.get("period", "all")
    if period not in PERIOD_DAYS and period not in {"all", "original"}:
        return jsonify({"message": "Please select a valid landscape view."}), 400

    original = original_peaks()
    peaks = original if period in {"all", "original"} else {}

    #Aggregation pipeline to get the counts of words submitted in the specified period. If period is original, it will not query the database and will only return the original peaks
    if period != "original":
        pipeline = []
        if period in PERIOD_DAYS:
            start, end = date_bounds(period, datetime.now(timezone.utc))
            pipeline.append({"$match": {"submitted_at": {"$gte": start, "$lt": end}}})

        pipeline.extend([
            {"$sort": {"submitted_at": 1, "_id": 1}},
            {"$group": {
                "_id": "$normalized_word",
                "word": {"$first": "$word"},
                "count": {"$sum": 1},
            }},
        ])

        try:
            for group in submissions().aggregate(pipeline):
                key = group["_id"]

                if key not in peaks:
                    peaks[key] = {
                        "word": group["word"],
                        "normalized_word": key,
                        "count": 0,
                    }

                peaks[key]["count"] += group["count"]
        except PyMongoError as error:
            app.logger.warning("MongoDB landscape query failed (%s)", type(error).__name__)
            return jsonify({"message": "This landscape view is unavailable. Please try again."}), 503

    result = []
    for key, peak in sorted(peaks.items()):
        #Use the original spelling to keep historical peaks in the same spot.
        terrain_word = None
        if key in original:
            terrain_word = original[key]["word"]

        #Add the peak to the result list with the original spelling, normalized spelling, count, and terrain word (if it exists)
        result.append({
            "word": peak["word"],
            "normalized_word": peak["normalized_word"],
            "count": peak["count"],
            "terrain_word": terrain_word,
        })

    return jsonify(result)

#troubles
@app.cli.command("mongo-ping")
def mongo_ping():
    try:
        mongo_client().admin.command("ping")
    except PyMongoError as error:
        raise click.ClickException(f"MongoDB ping failed ({type(error).__name__}).") from None
    click.echo("MongoDB ping succeeded.")


if __name__ == "__main__":
    app.run(debug=True, port=5001)