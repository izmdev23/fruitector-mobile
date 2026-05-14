export const parseUtcDate = (dateString: string | null | undefined): Date | null => {
  if (!dateString) return null;
  
  // If it's a date-only string (YYYY-MM-DD), JS naturally parses it as UTC.
  // Appending 'Z' can cause 'Invalid Date' in Hermes.
  if (dateString.length === 10 && /^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    const date = new Date(dateString);
    return isNaN(date.getTime()) ? null : date;
  }

  // Replace spaces with 'T' if present (e.g., SQL format to ISO 8601)
  let ds = dateString.replace(' ', 'T');
  
  // If the string doesn't contain a timezone indicator (like 'Z', '+08:00', '-05:00'),
  // we assume it's UTC and append 'Z'
  if (!ds.endsWith('Z') && !ds.includes('+') && !ds.match(/-\d{2}:\d{2}$/)) {
    if (!ds.includes('T')) {
      ds += 'T00:00:00';
    }
    ds += 'Z';
  }
  
  const date = new Date(ds);
  return isNaN(date.getTime()) ? null : date;
};

export const formatLocalDate = (dateString: string | null | undefined): string => {
  const date = parseUtcDate(dateString);
  return date ? date.toLocaleDateString() : 'N/A';
};

export const formatLocalDateTime = (dateString: string | null | undefined): string => {
  const date = parseUtcDate(dateString);
  if (!date) return 'N/A';
  
  const datePart = date.toLocaleDateString();
  const timePart = date.toLocaleTimeString([], { 
    hour: '2-digit', 
    minute: '2-digit', 
    hour12: true 
  });
  
  return `${datePart} ${timePart}`;
};
