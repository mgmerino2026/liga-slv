import React from 'react';

// Country flag image component (renders cleanly on Windows browsers)
export function Flag({ country }) {
  const code = country === 'US' ? 'us' : 'sv';
  const label = country === 'US' ? 'USA' : 'El Salvador';
  return (
    <img
      src={`https://flagcdn.com/w20/${code}.png`}
      srcSet={`https://flagcdn.com/w40/${code}.png 2x`}
      width="18"
      height="13"
      alt={label}
      className="inline-block rounded-[2px] object-cover shadow-sm shrink-0"
    />
  );
}

export default Flag;
