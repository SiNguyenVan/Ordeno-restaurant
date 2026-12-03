const TRANSPORT_TYPE = Object.freeze({
  WALK: 'walk',
  BIKE: 'bike',
  MOTORBIKE: 'motorbike',
  CARGOBIKE: 'cargobike',
  CAR: 'car',
});

const TRANSPORT_TYPE_VALUES = Object.freeze(Object.values(TRANSPORT_TYPE));

const isValidTransportType = (value) => {
  if (value === undefined || value === null) return false;
  return TRANSPORT_TYPE_VALUES.includes(String(value).trim().toLowerCase());
};

module.exports = {
  TRANSPORT_TYPE,
  TRANSPORT_TYPE_VALUES,
  isValidTransportType,
};
