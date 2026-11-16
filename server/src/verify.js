// Austrian universities and their e-mail domains (students usually get a
// subdomain, e.g. student.tuwien.ac.at, which also matches).
export const UNI_DOMAINS = [
  ['Uni Wien', ['univie.ac.at']], ['TU Wien', ['tuwien.ac.at']], ['WU Wien', ['wu.ac.at']], ['BOKU', ['boku.ac.at']],
  ['MedUni Wien', ['meduniwien.ac.at']], ['FH Technikum Wien', ['technikum-wien.at']], ['Angewandte', ['uni-ak.ac.at']],
  ['Uni Graz', ['uni-graz.at']], ['TU Graz', ['tugraz.at']], ['FH Joanneum', ['fh-joanneum.at']], ['MedUni Graz', ['medunigraz.at']],
  ['KUG', ['kug.ac.at']], ['JKU Linz', ['jku.at']], ['Kunstuni Linz', ['ufg.at']], ['FH Oberösterreich', ['fh-ooe.at', 'fh-hagenberg.at']],
  ['Uni Salzburg', ['plus.ac.at', 'sbg.ac.at']], ['Mozarteum', ['moz.ac.at']], ['FH Salzburg', ['fh-salzburg.ac.at']], ['PMU', ['pmu.ac.at']],
  ['Uni Innsbruck', ['uibk.ac.at']], ['MCI', ['mci.edu', 'mci4me.at']], ['MedUni Innsbruck', ['i-med.ac.at']],
  ['Uni Klagenfurt', ['aau.at']], ['FH Kärnten', ['fh-kaernten.at', 'fh-kaernten.ac.at']], ['FH St. Pölten', ['fhstp.ac.at']],
  ['NDU', ['ndu.ac.at']], ['Montanuni Leoben', ['unileoben.ac.at']], ['FH Vorarlberg', ['fhv.at']],
];

export function institutionFor(email) {
  const domain = String(email || '').toLowerCase().split('@')[1] || '';
  if (!domain) return null;
  for (const [name, domains] of UNI_DOMAINS) {
    if (domains.some((d) => domain === d || domain.endsWith('.' + d))) return name;
  }
  return domain.endsWith('.ac.at') ? 'Austrian university' : null;
}
