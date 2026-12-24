import React from 'react';

const COUNTRY_FLAGS = {
  SV: { code: 'sv', label: 'El Salvador' },
  US: { code: 'us', label: 'USA' },
  HN: { code: 'hn', label: 'Honduras' },
};

// Country flag image component (renders cleanly on Windows browsers)
export function Flag({ country }) {
  const normalized = String(country || 'SV').trim().toUpperCase();
  const { code, label } = COUNTRY_FLAGS[normalized] || COUNTRY_FLAGS.SV;
  return (
    <img
      src={`https://flagcdn.com/w20/${code}.png`}
      srcSet={`https://flagcdn.com/w40/${code}.png 2x`}
      width="18"
      height="13"
      alt={label}
      title={label}
      className="inline-block rounded-[2px] object-cover shadow-sm shrink-0"
    />
  );
}

export default Flag;
