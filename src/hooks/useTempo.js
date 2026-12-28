import { useEffect, useState } from "react";

async function hourly(url, lat, lon, fields) {
  const query = new URLSearchParams({ latitude: lat, longitude: lon, hourly: fields, forecast_hours: 120 });
  const res = await fetch(`${url}?${query}`);
  const json = await res.json();
  if (!res.ok) throw new Error(json.reason || `HTTP ${res.status}`);
  return json.hourly;
}

export function useTempo(lat, lon) {

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false); // nothing loads until a place is chosen
  const [error, setError] = useState(null);

  useEffect(() => {
    if (lat == null || lon == null) return;

    const fetchData = async () => {
      setLoading(true);
      setError(null);

      try {
        // Both services answer hour by hour from now on, in UTC.
        const [air, weather] = await Promise.all([
          hourly("https://air-quality-api.open-meteo.com/v1/air-quality", lat, lon,
            "pm2_5,nitrogen_dioxide,us_aqi_pm2_5,us_aqi_nitrogen_dioxide"),
          hourly("https://api.open-meteo.com/v1/forecast", lat, lon,
            "weather_code,temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,cloud_cover"),
        ]);

        const normalized = air.time.map((hour, i) => {
          const time = `${hour}Z`;
          const pm25 = air.pm2_5[i];
          const no2 = air.nitrogen_dioxide[i];
          const aqi_pm25 = air.us_aqi_pm2_5[i];
          const aqi_no2 = air.us_aqi_nitrogen_dioxide[i];

          const wc = weather.weather_code[i];
          const temp = weather.temperature_2m[i];
          const rh = weather.relative_humidity_2m[i];
          const wind = weather.wind_speed_10m[i];
          const prec = weather.precipitation[i];
          const cloud = weather.cloud_cover[i];
          const { text, icon } = getWeatherTextIcon(wc, cloud, prec);

          return {
            time,
            pollution: { pm25, no2, aqi_pm25, aqi_no2 },
            weather: {
              code: wc ?? null,
              text,
              icon,
              temperature: temp ?? null,
              humidity: rh ?? null,
              windspeed: wind ?? null,
              precipitation: prec ?? null,
              cloudcover: cloud ?? null,
            },
          };
        });

        // the air forecast can be shorter than the weather forecast
        setData(normalized.filter((h) => h.pollution.aqi_pm25 != null));
      } catch (err) {
        console.error("❌ fetch error:", err);
        setError(err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [lat, lon]);

  
  return { data, error, loading };
}


const weatherCodeMap = {
  0: { text: "clear", icon: "☀️" },
  1: { text: "mainly clear", icon: "🌤" },
  2: { text: "partly cloudy", icon: "⛅" },
  3: { text: "overcast", icon: "☁️" },
  45: { text: "fog", icon: "🌫" },
  48: { text: "rime fog", icon: "🌫" },
  51: { text: "light drizzle", icon: "🌦" },
  53: { text: "moderate drizzle", icon: "🌦" },
  55: { text: "dense drizzle", icon: "🌧" },
  56: { text: "light freezing drizzle", icon: "🌧❄️" },
  57: { text: "dense freezing drizzle", icon: "🌧❄️" },
  61: { text: "slight rain", icon: "🌧" },
  63: { text: "moderate rain", icon: "🌧" },
  65: { text: "heavy rain", icon: "🌧" },
  66: { text: "light freezing rain", icon: "🌧❄️" },
  67: { text: "heavy freezing rain", icon: "🌧❄️" },
  71: { text: "slight snow", icon: "❄️" },
  73: { text: "moderate snow", icon: "❄️" },
  75: { text: "heavy snow", icon: "❄️" },
  77: { text: "snow grains", icon: "❄️" },
  80: { text: "slight rain showers", icon: "🌦" },
  81: { text: "moderate rain showers", icon: "🌦" },
  82: { text: "violent rain showers", icon: "⛈" },
  85: { text: "slight snow showers", icon: "❄️" },
  86: { text: "heavy snow showers", icon: "❄️" },
  95: { text: "thunderstorm", icon: "⛈" },
  96: { text: "thunderstorm w/ hail (light)", icon: "⛈" },
  99: { text: "thunderstorm w/ hail (heavy)", icon: "⛈" },
};

function getWeatherTextIcon(wc, cloud = 0, prec = 0) {
  // Use exact weather code if available
  if (wc != null && weatherCodeMap[wc]) return weatherCodeMap[wc];

  // Fallback: base on cloud fraction
  let text, icon;
  if (cloud < 0.1) {
    text = "clear";
    icon = "☀️";
  } else if (cloud < 0.3) {
    text = "slightly cloudy";
    icon = "🌤";
  } else if (cloud < 0.6) {
    text = "partly cloudy";
    icon = "⛅";
  } else if (cloud < 0.8) {
    text = "mostly cloudy";
    icon = "🌥";
  } else {
    text = "overcast";
    icon = "☁️";
  }

  // Add precipitation info if present
  if (prec > 0) {
    if (prec < 2) {
      text += " 🌦";
      icon = "🌦";
    } else if (prec < 5) {
      text += " 🌧";
      icon = "🌧";
    } else {
      text += " ⛈";
      icon = "⛈";
    }
  }

  return { text, icon };
}
