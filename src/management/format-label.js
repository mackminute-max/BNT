// Player-facing name for a race format. The stored id stays 'Pure'; players see Honors Racing.
export const formatLabel=f=>f==='Pure'?'Honors':f==='Combat'?'Combat':String(f??'');
