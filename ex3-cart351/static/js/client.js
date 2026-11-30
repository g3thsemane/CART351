/* PLEASE DO NOT CHANGE THIS FRAMEWORK ....
the get requests are all implemented and working ... 
so there is no need to alter ANY of the existing code: 
rather you just ADD your own ... */

window.onload = function () {
  document.querySelector("#queryChoice").selectedIndex = 0;
  //create once :)
  let description = document.querySelector("#Ex4_title");
  //array to hold the dataPoints
  let dataPoints = [];

  // /**** GeT THE DATA initially :: default view *******/
  // /*** no need to change this one  **/
  runQueryDefault("onload");

  /***** Get the data from drop down selection ****/
  let querySelectDropDown = document.querySelector("#queryChoice");

  querySelectDropDown.onchange = function () {
    console.log(this.value);
    let copyVal = this.value;
    console.log(copyVal);
    runQuery(copyVal);
  };

  /******************* RUN QUERY***************************  */
  async function runQuery(queryPath) {
    // // //build the url -end point
    const url = `/${queryPath}`;
    try {
      let res = await fetch(url);
      let resJSON = await res.json();
      console.log(resJSON);

      // The selection can change while MongoDB is returning the results.
      if (querySelectDropDown.value !== queryPath) {
        return;
      }

      //reset the
      document.querySelector("#childOne").innerHTML = "";
      document.querySelector("#childOne").classList.remove("chart-container");
      description.textContent = "";
      document.querySelector("#parent-wrapper").style.background =
        "rgba(51,102,255,.2)";

      switch (queryPath) {
        case "default": {
          displayAsDefault(resJSON);
          break;
        }
        case "one": {
          //sabine done
          displayInCirclularPattern(resJSON);
          break;
        }
        case "two": {
          //sabine done
          displayByGroups(resJSON, "weather", "eventName");
          break;
        }
        /***** TO DO FOR EXERCISE 4 *************************
         ** 1: Once you have implemented the mongodb query in server.py,
         ** you will receive it from the get request (THE FETCH HAS ALREADY BEEN IMPLEMENTED:: SEE ABOVE) 
         ** and will automatically will enter into the correct select case
         **  - based on the value that the user chose from the drop down list...)
         ** You need to design and call a custom display function FOR EACH query that you construct ...
         ** 4 queries - I want 4 UNIQUE display functions - you can use the ones I created
         ** as inspiration ONLY - DO NOT just copy and change colors ... experiment, explore, change ...
         ** you can create your own custom objects - but NO images, video or sound... (will get 0).
         ** bonus: if your visualizations(s) are interactive or animate.
         ****/
        case "three": {
          displayPositiveMoods(resJSON);
          break;
        }
        case "four": {
          displayEventAverages(resJSON);
          break;
        }

        case "five": {
          displayWeekdayStrengths(resJSON);
          break;
        }
        case "six": {
          displayWeatherMoods(resJSON);
          break;
        }
        default: {
          console.log("default case");
          break;
        }
      } //switch
    } catch (err) {
      console.log(err);
    }
  }
  //will make a get request for the data ...

  /******************* RUN DEFAULT QUERY***************************  */
  async function runQueryDefault(queryPath) {
    // // //build the url -end point
    const url = `/${queryPath}`;
    try {
      let res = await fetch(url);
      let resJSON = await res.json();
      console.log(resJSON);
      if (querySelectDropDown.value === "default") {
        displayAsDefault(resJSON);
      }
    } catch (err) {
      console.log(err);
    }
  }

  function addElement(parent, tag, text, className) {
    let element = document.createElement(tag);
    element.textContent = text;
    if (className) {
      element.classList.add(className);
    }
    parent.appendChild(element);
    return element;
  }

  function makeChart(title, note, count) {
    let parent = document.querySelector("#childOne");
    parent.classList.add("chart-container");
    parent.style.height = "auto";
    let chart = addElement(parent, "section", "", "query-chart");
    addElement(chart, "h3", title);
    addElement(chart, "p", `${count} responses. ${note}`, "chart-note");
    return chart;
  }

  function makeChartTable(chart, firstLabel, labels) {
    let table = addElement(chart, "table", "", "chart-table");
    let head = addElement(table, "thead", "");
    let row = addElement(head, "tr", "");
    addElement(row, "th", firstLabel).scope = "col";
    for (let i = 0; i < labels.length; i++) {
      addElement(row, "th", labels[i]).scope = "col";
    }
    return addElement(table, "tbody", "");
  }

  function displayPositiveMoods(resultObj) {
    let results = resultObj.results;
    let moods = resultObj.moods;
    let counts = {};
    for (let i = 0; i < moods.length; i++) {
      counts[moods[i]] = [0, 0, 0];
    }

    for (let i = 0; i < results.length; i++) {
      let strength = results[i].after_mood_strength;
      let band = 0;
      if (strength > 6) {
        band = 2;
      } else if (strength > 3) {
        band = 1;
      }
      counts[results[i].after_mood][band]++;
    }

    let largest = 1;
    for (let i = 0; i < moods.length; i++) {
      let bands = counts[moods[i]];
      largest = Math.max(largest, bands[0] + bands[1] + bands[2]);
    }

    let chart = makeChart("Positive moods after an event",
      "Bar length shows the number of responses. Each color is an after-mood strength band.",
      results.length);
    let legend = addElement(chart, "div", "", "mood-legend");
    addElement(legend, "span", "1–3", "mood-band-0");
    addElement(legend, "span", "4–6", "mood-band-1");
    addElement(legend, "span", "7–10", "mood-band-2");

    for (let i = 0; i < moods.length; i++) {
      let bands = counts[moods[i]];
      let row = addElement(chart, "div", "", "mood-row");
      addElement(row, "span", moods[i]);
      let bar = addElement(row, "div", "", "mood-bar");
      for (let j = 0; j < bands.length; j++) {
        if (bands[j] > 0) {
          let segment = addElement(bar, "span", bands[j], `mood-band-${j}`);
          segment.style.width = `${bands[j] / largest * 100}%`;
        }
      }
      addElement(row, "strong", bands[0] + bands[1] + bands[2]);
    }
  }

  function displayEventAverages(resultObj) {
    let results = resultObj.results;
    let events = [];
    //Entries with the same event name are next to each other in the results.
    for (let i = 0; i < results.length; i++) {
      let entry = results[i];
      let event = events[events.length - 1];
      if (!event || event.name !== entry.event_name) {
        event = {name: entry.event_name, count: 0, strength: 0};
        events.push(event);
      }
      event.count++;
      event.strength += entry.event_affect_strength;
    }

    let chart = makeChart("Average effect by event",
      "Each dot marks the mean event affect strength on a scale from 1 to 10.", results.length);
    let header = addElement(chart, "div", "", "event-row");
    addElement(header, "strong", "Event");
    let scale = addElement(header, "div", "", "event-scale");
    addElement(scale, "span", "1");
    addElement(scale, "span", "10");
    addElement(header, "strong", "Mean");
    addElement(header, "strong", "Responses");

    for (let i = 0; i < events.length; i++) {
      let event = events[i];
      let mean = event.strength / event.count;
      let row = addElement(chart, "div", "", "event-row");
      addElement(row, "span", event.name);
      let track = addElement(row, "div", "", "event-track");
      let dot = addElement(track, "span", "", "event-dot");
      dot.style.left = `${(mean - 1) / 9 * 100}%`;
      addElement(row, "span", mean.toFixed(1));
      addElement(row, "span", event.count);
    }
  }

  function displayWeekdayStrengths(resultObj) {
    let results = resultObj.results;
    let days = ["Monday", "Tuesday"];
    let strengths = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    let counts = {Monday: Array(10).fill(0), Tuesday: Array(10).fill(0)};
    let largest = 1;
    for (let i = 0; i < results.length; i++) {
      let entry = results[i];
      let index = entry.event_affect_strength - 1;
      counts[entry.day][index]++;
      largest = Math.max(largest, counts[entry.day][index]);
    }

    let chart = makeChart("Monday and Tuesday event strengths",
      "Columns show event affect strength. Circle area and the number below it show frequency.",
      results.length);
    let table = makeChartTable(chart, "Day", strengths);
    for (let i = 0; i < days.length; i++) {
      let row = addElement(table, "tr", "");
      addElement(row, "th", days[i]).scope = "row";
      for (let j = 0; j < strengths.length; j++) {
        let count = counts[days[i]][j];
        let cell = addElement(row, "td", "");
        let space = addElement(cell, "div", "", "bubble-space");
        let bubble = addElement(space, "div", "", "strength-bubble");
        let size = 52 * Math.sqrt(count / largest);
        bubble.style.width = `${size}px`;
        bubble.style.height = `${size}px`;
        addElement(cell, "span", count);
      }
    }
  }

  function displayWeatherMoods(resultObj) {
    let results = resultObj.results;
    let moods = resultObj.moods;
    let weather = [];
    let counts = {};
    let largest = 1;
    for (let i = 0; i < results.length; i++) {
      let entry = results[i];
      if (!counts[entry.weather]) {
        weather.push(entry.weather);
        counts[entry.weather] = {};
        for (let j = 0; j < moods.length; j++) {
          counts[entry.weather][moods[j]] = 0;
        }
      }
      counts[entry.weather][entry.after_mood]++;
      largest = Math.max(largest, counts[entry.weather][entry.after_mood]);
    }

    let chart = makeChart("Weather when both moods were negative",
      "Columns show the after-mood. Darker cells mean more responses for that mood and weather.",
      results.length);
    let table = makeChartTable(chart, "Weather", moods);
    for (let i = 0; i < weather.length; i++) {
      let row = addElement(table, "tr", "");
      addElement(row, "th", weather[i]).scope = "row";
      for (let j = 0; j < moods.length; j++) {
        let count = counts[weather[i]][moods[j]];
        let cell = addElement(row, "td", count, "weather-cell");
        cell.style.backgroundColor = `rgba(93, 52, 158, ${0.5 * count / largest})`;
      }
    }
  }

  /*******************DISPLAY AS GROUP****************************/

  function displayByGroups(resultObj, propOne, propTwo) {
    dataPoints = [];
    let finalHeight = 0;
    //order by WEATHER and Have the event names as the color  ....

    //set background of parent ... for fun ..
    document.querySelector("#parent-wrapper").style.background =
      "rgba(51, 153, 102,1)";
    description.textContent = "BY WEATHER AND ALSO HAVE EVENT NAMES {COLOR}";
    description.style.color = "rgb(179, 230, 204)";

    let coloredEvents = {};
    let resultSet = resultObj.results;

    //reget
    let possibleEvents = resultObj.events;
    let possibleColors = [
      "rgb(198, 236, 217)",
      "rgb(179, 230, 204)",
      "rgb(159, 223, 190)",
      "rgb(140, 217, 177)",
      "rgb(121, 210, 164)",
      "rgb(102, 204, 151)",
      "rgb(83, 198, 138)",
      "rgb(64, 191, 125)",
      "rgb(255, 204, 179)",
      "rgb(255, 170, 128)",
      "rgb(255, 153, 102)",
      "rgb(255, 136, 77)",
      "rgb(255, 119, 51)",
      "rgb(255, 102, 26)",
      "rgb(255, 85, 0)",
      "rgb(230, 77, 0)",
      "rgb(204, 68, 0)",
    ];

    for (let i = 0; i < possibleColors.length; i++) {
      coloredEvents[possibleEvents[i]] = possibleColors[i];
    }

    let offsetX = 20;
    let offsetY = 150;
    // find the weather of the first one ...
    let currentGroup = resultSet[0][propOne];
    console.log(currentGroup);
    let xPos = offsetX;
    let yPos = offsetY;

    for (let i = 0; i < resultSet.length - 1; i++) {
      dataPoints.push(
        new myDataPoint(
          resultSet[i].dataId,
          resultSet[i].day,
          resultSet[i].weather,
          resultSet[i].start_mood,
          resultSet[i].after_mood,
          resultSet[i].after_mood_strength,
          resultSet[i].event_affect_strength,
          resultSet[i].event_name,
          //map to the EVENT ...
          coloredEvents[resultSet[i].event_name],
          //last parameter is where should this go...
          document.querySelector("#childOne"),
          //which css style///
          "point_two"
        )
      );

      /** check if we have changed group ***/
      if (resultSet[i][propOne] !== currentGroup) {
        //update
        currentGroup = resultSet[i][propOne];
        offsetX += 150;
        offsetY = 150;
        xPos = offsetX;
        yPos = offsetY;
      }
      // if not just keep on....
      else {
        if (i % 10 === 0 && i !== 0) {
          xPos = offsetX;
          yPos = yPos + 15;
        } else {
          xPos = xPos + 15;
        }
      } //end outer else

      dataPoints[i].update(xPos, yPos);
      finalHeight = yPos;
    } //for

    document.querySelector("#childOne").style.height = `${finalHeight + 20}px`;
  } //function

  /*****************DISPLAY IN CIRCUlAR PATTERN:: <ONE>******************************/
  function displayInCirclularPattern(resultOBj) {
    //reset
    dataPoints = [];
    let xPos = 0;
    let yPos = 0;
    //for circle drawing
    let angle = 0;
    let centerX = window.innerWidth / 2;
    let centerY = 350;

    let scalar = 300;
    let yHeight = Math.cos(angle) * scalar + centerY;

    let resultSet = resultOBj.results;
    let coloredMoods = {};

    let possibleMoods = resultOBj.moods;
    let possibleColors = [
      "rgba(0, 64, 255,.5)",
      "rgba(26, 83, 255,.5)",
      "rgba(51, 102, 255,.7)",
      "rgba(51, 102, 255,.4)",
      "rgba(77, 121,255,.6)",
      "rgba(102, 140, 255,.6)",
      "rgba(128, 159, 255,.4)",
      "rgba(153, 179, 255,.3)",
      "rgba(179, 198, 255,.6)",
      "rgba(204, 217, 255,.4)",
    ];

    for (let i = 0; i < possibleMoods.length; i++) {
      coloredMoods[possibleMoods[i]] = possibleColors[i];
    }

    //set background of parent ... for fun ..
    document.querySelector("#parent-wrapper").style.background =
      "rgba(0, 26, 102,1)";
    description.textContent = "BY AFTER MOOD";
    description.style.color = "rgba(0, 64, 255,.5)";

    for (let i = 0; i < resultSet.length - 1; i++) {
      dataPoints.push(
        new myDataPoint(
          resultSet[i].dataId,
          resultSet[i].day,
          resultSet[i].weather,
          resultSet[i].start_mood,
          resultSet[i].after_mood,
          resultSet[i].after_mood_strength,
          resultSet[i].event_affect_strength,
          resultSet[i].event_name,
          //map to the day ...
          coloredMoods[resultSet[i].after_mood],
          //last parameter is where should this go...
          document.querySelector("#childOne"),
          //which css style///
          "point_two"
        )
      );
      /*** circle drawing ***/
      xPos = Math.sin(angle) * scalar + centerX;
      yPos = Math.cos(angle) * scalar + centerY;
      angle += 0.13;

      if (angle > 2 * Math.PI) {
        angle = 0;
        scalar -= 20;
      }
      dataPoints[i].update(xPos, yPos);
    } //for

    document.querySelector("#childOne").style.height = `${yHeight}px`;
  } //function

  /*****************DISPLAY AS DEFAULT GRID :: AT ONLOAD ******************************/
  function displayAsDefault(resultOBj) {
    //reset
    dataPoints = [];
    let xPos = 0;
    let yPos = 0;
    const NUM_COLS = 50;
    const CELL_SIZE = 20;
    let coloredDays = {};
    let resultSet = resultOBj.results;
    possibleDays = resultOBj.days;
    /*
  1: get the array of days (the second entry in the resultOBj)
  2: for each possible day (7)  - create a key value pair -> day: color and put in the
  coloredDays object
  */
    console.log(possibleDays);
    let possibleColors = [
      "rgb(255, 102, 153)",
      "rgb(255, 77, 136)",
      "rgb(255, 51, 119)",
      "rgb(255, 26, 102)",
      "rgb(255, 0, 85)",
      "rgb(255, 0, 85)",
      "rgb(255, 0, 85)",
    ];

    for (let i = 0; i < possibleDays.length; i++) {
      coloredDays[possibleDays[i]] = possibleColors[i];
    }
/* for through each result
1: create a new MyDataPoint object and pass the properties from the db result entry to the object constructor
2: set the color using the coloredDays object associated with the resultSet[i].day
3:  put into the dataPoints array.
**/
    //set background of parent ... for fun ..
    document.querySelector("#parent-wrapper").style.background =
      "rgba(255,0,0,.4)";
    description.textContent = "DEfAULT CASE";
    description.style.color = "rgb(255, 0, 85)";

    //last  element is the helper array...
    for (let i = 0; i < resultSet.length - 1; i++) {
      dataPoints.push(
        new myDataPoint(
          resultSet[i].dataId,
          resultSet[i].day,
          resultSet[i].weather,
          resultSet[i].start_mood,
          resultSet[i].after_mood,
          resultSet[i].after_mood_strength,
          resultSet[i].event_affect_strength,
          resultSet[i].evnet_name,
          //map to the day ...
          coloredDays[resultSet[i].day],
          //last parameter is where should this go...
          document.querySelector("#childOne"),
          //which css style///
          "point"
        )
      );

      /** this code is rather brittle - but does the job for now .. draw a grid of data points ..
//*** drawing a grid ****/
      if (i % NUM_COLS === 0) {
        //reset x and inc y (go to next row)
        xPos = 0;
        yPos += CELL_SIZE;
      } else {
        //just move along in the column
        xPos += CELL_SIZE;
      }
      //update the position of the data point...
      dataPoints[i].update(xPos, yPos);
    } //for
    document.querySelector("#childOne").style.height = `${yPos + CELL_SIZE}px`;
  } //function

  /***********************************************/
};
