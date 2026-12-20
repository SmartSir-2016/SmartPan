// Japanese AV label / series prefixes (uppercase).
// Users can add more in 海报墙 → 刮削设置 → JAV 番号刮削 → 自定义番号前缀.
export const AV_PREFIXES = Object.freeze([
  // S1 / S1 NO.1 STYLE
  'SSIS', 'SSNI', 'SSPD', 'SSND', 'SSE', 'SONE', 'SOE', 'SPS', 'SNIS',
  // SOD Create / SOD Star
  'STARS', 'START', 'STAR', 'SACE', 'SAME', 'SAVR', 'SAGA', 'SACR',
  'SDDE', 'SDNM', 'SDMM', 'SDMT', 'SDJS', 'SDAB', 'SDSI', 'SDMU', 'SDDM',
  'SDNT', 'SDAM', 'SDNI', 'SDAD', 'SDED', 'SDTO', 'SDSE', 'SDAS', 'SDV',
  'SDVS', 'SDMF', 'SDMS', 'SDTS', 'SEN', 'SVS',
  // Moodyz
  'MIDE', 'MIDV', 'MIRD', 'MIAA', 'MIAS', 'MIGD', 'MINT', 'MIMK', 'MIDD',
  'MIBD', 'MISM', 'MIST', 'MIZD', 'MIX',
  // Madonna labels
  'JUR', 'JUX', 'JUQ', 'JUL', 'JUN', 'JUS', 'JUY', 'JUK', 'JUKD',
  'JUFE', 'JUFD', 'JUF', 'JUC', 'JUZ', 'JOD', 'JMT', 'JNT', 'JOB',
  // Attackers
  'ADN', 'ATID', 'SHKD', 'SHK', 'ATAD', 'RBD', 'RBDD', 'RBK', 'RBT',
  'JBD', 'JBT',
  // IdeaPocket / Premium
  'IPTD', 'IPZ', 'IPX', 'IPZZ', 'IPIT', 'IPVR', 'IPBD', 'IPSD', 'IPSR',
  'IPZK', 'IDBD', 'IDOL', 'PGD', 'PBD', 'PJD', 'PJSD',
  // Prestige
  'ABS', 'ABP', 'ABW', 'ABF', 'ABE', 'ABSS', 'ABSD',
  // MGS
  'MGS', 'MGM', 'MGC', 'MGP', 'MGT',
  // KMP
  'MKMP', 'KMP', 'KMPS', 'KMPD', 'KMVR', 'KMV', 'KMHR', 'KMH',
  // E-BODY / KiraKira / Fitch
  'EBOD', 'EYAN', 'MKCK', 'MKD', 'KIRD', 'KIBD', 'KISD', 'KIR', 'KIB', 'KIS',
  'FITCH',
  // Wanz Factory
  'WANZ', 'NWF', 'BWM', 'BWN', 'BMW',
  // Hunter
  'HUNT', 'HUNTA', 'HUNTC', 'HUNTB', 'HUNTD', 'HUNTE',
  // Natural High
  'NHDT', 'NHDTA', 'NHDTB', 'NHDTC', 'NHDTD', 'NHDTE', 'NHDTF', 'NHDTG',
  'NHDTH', 'NHDTI', 'NHDTJ', 'RHS', 'RHDT', 'RHE',
  // Deep's
  'DVTR', 'DVDF', 'DVDES', 'DVMM', 'DVAM', 'DVIN', 'DVDMS', 'DVPR', 'DVRT',
  'DVAD', 'DVAS',
  // Rocket / TMA
  'RCT', 'RCTD', 'RCTE', 'RCTA', 'TMA', 'T28', 'TMAVR',
  // Kawaii / Max-A
  'KAWD', 'KAPD', 'KWBD', 'KWB', 'KWD', 'XVSR', 'MXD', 'MXGS', 'MX3DS', 'MX3D',
  // Venus / Team Zero / Real Works
  'VEMA', 'VAGU', 'VENU', 'VEO', 'ZEX', 'ZEAA', 'ZXX', 'REAL', 'NATR',
  // 本中 / 溜池 / OPPAI
  'HND', 'TKD', 'TKI', 'PPPD', 'PPPE', 'PPPF', 'PPPG', 'OPP', 'OPPAI',
  // Dandy / Das! / FALENO / DAHLIA / MUTEKI
  'DANDY', 'DAN', 'CJOD', 'CJOB', 'DASD', 'FSDSS', 'FSD', 'FALENO',
  'DLDSS', 'DLD', 'TEK', 'ONED', 'UFD',
  // Other common Japanese labels
  'MOND', 'MOGI', 'MDB', 'MDBK', 'MDBD', 'HODV', 'HOD', 'SORA', 'SGK',
  'SGA', 'SGV', 'WAAA', 'ROYD', 'NACR', 'CEAD', 'NKKD', 'HZGD', 'SVDVD',
  'MAD', 'YMD', 'SRXV', 'SRX', 'TEAM', 'LADY', 'HAVD', 'RKI', 'BBI', 'BOKD',
  'CMV', 'EKD', 'GDQD', 'GENT', 'GTJ', 'IBW', 'IEN', 'KANE', 'NEO', 'NTR',
  'OBA', 'OKSN', 'AVOP', 'AVSA', 'AVSW', 'AVGL', 'AIVE', 'AISS', 'AISE',
  'AIN', 'AIKA', 'ARM', 'ARMG', 'ARSO', 'ALDN', 'ALEX', 'ALIC', 'AMBI',
  'AMD', 'AMG', 'AMO', 'AMRC', 'ANAL', 'ANFD', 'ANMA', 'ANOS', 'AOH',
  'AOZ', 'APKH', 'APNS', 'ART', 'ASD', 'ASFD', 'ASGM', 'ASGV', 'ASIA',
  'ASJR', 'ASKD', 'ASMD', 'ASMG', 'ASMP', 'ASNM', 'ASO', 'ASRV', 'ASSA',
  'ASSD', 'ASSM', 'AST', 'ATOM', 'AVA', 'AVB', 'AVG', 'AVK', 'AVN', 'AVS',
  'AVT', 'AWD', 'AYA',
  // Amateur / Prestige amateur series
  'SIRO', 'SIMM', 'SIMA', 'SHIRO',
  // Misc labels
  'BBAN', 'BID', 'BBP', 'BLK', 'BOM', 'BON', 'BUI', 'CHRV', 'CLUB', 'CSD',
  'CUS', 'DBUD', 'DDT', 'DHLA', 'DMD', 'DMS', 'DNK', 'DOB', 'DOD', 'DOG',
  'DOK', 'DOL', 'DOM', 'DON', 'DOS', 'DOU', 'DRS', 'DSE', 'DSD', 'DSI',
  'DSK', 'DSM', 'DSR', 'DSS', 'DST', 'DSU', 'DSV', 'DSX', 'DSY', 'DSZ',
  'EDD', 'EMO', 'EMS', 'ENKI', 'ESK', 'EVO', 'FCT', 'FET', 'FINE',
]);

export function normalizeAvPrefixes(values = []) {
  const raw = Array.isArray(values) ? values : String(values || '').split(/[\s,，;；]+/);
  const result = new Set();
  for (const value of raw) {
    const token = String(value || '')
      .normalize('NFKC')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (token.length >= 2 && token.length <= 16) result.add(token);
  }
  return [...result];
}
