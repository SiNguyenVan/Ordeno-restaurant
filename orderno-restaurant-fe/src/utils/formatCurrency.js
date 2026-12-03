export const formatPLN = (amount) => {
  if (amount == null) return '';
  return (
    new Intl.NumberFormat('pl-PL', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount) + ' PLN'
  );
};

export const formatVND = formatPLN;
