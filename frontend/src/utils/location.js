const formatCoordinates = (latitude, longitude) =>
  `${Number(latitude).toFixed(6)}, ${Number(longitude).toFixed(6)}`;

export function mergeLocationCoordinates(location, previousLatitude, previousLongitude, latitude, longitude) {
  let placeName = String(location || '').trim();

  if (previousLatitude != null && previousLongitude != null) {
    const previousCoordinates = formatCoordinates(previousLatitude, previousLongitude);
    for (const suffix of [` (${previousCoordinates})`, `, ${previousCoordinates}`, ` · ${previousCoordinates}`, previousCoordinates]) {
      if (placeName.endsWith(suffix)) {
        placeName = placeName.slice(0, -suffix.length).trim();
        break;
      }
    }
  }

  if (latitude == null || longitude == null) return placeName;
  const coordinates = formatCoordinates(latitude, longitude);
  return placeName ? `${placeName} (${coordinates})` : coordinates;
}
