# CART 351 Exercise Three

## Query three — Positive moods

Mongo uses $in to select entries with a positive after mood

the stacked bars chart shows the number of responses for each positive mood, divided into three strengh ranges: 1-3, 4-6, 7-10.

[Query three screenshot](screenshots/three.png)

## Query four — Average effect

Mongo retrieves all entries and sorts them by event name

the dot plot displays the average strenght of each event on a scale 1-10. The average and number of responses are displayed beside each event.

[Query four screenshot](screenshots/four.png)

## Query five — Monday and Tuesday event

Mongo uses $or to select entries from Monday or Tuesday and sorts them by event affect strength

The bubblechart compares the frequency of each strength ratung between the two days. The larger a circle is the more responses.

[Query five screenshot](screenshots/five.png)

## Query six — Weather when both moods were negative

MongoDB uses $and to select entries where both the starting and ending moods are negative, then sorts them by weather.

The heatmap shows the relationship between weather and negative after-moods. Darker cells represent a higher number of responses.

[Query six screenshot](screenshots/six.png)

## All together

Javascript sends a request to Flask when a query is selected. Flask retrieves the corresponding data from MongoDB and returns it as JSON. Debug View displays the raw data, while Nice View visualizes it using Javascript, HTML and CSS.
