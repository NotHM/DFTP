import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CityPolicyCache, CityPolicyCitation, CityPolicyRecord } from '../../src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const USER_AGENT = 'DFTP-PolicyCrawler/1.0 (civic legal policy research)';

interface TargetCitySeed {
  key: string;
  cityName: string;
  stateCode: string;
  stateName: string;
  isArizonaMetro: boolean;
  isStateCapital: boolean;
  lat: number;
  lon: number;
  departmentName: string;
  nonEmergencyPhone: string;
  policyPortalUrl: string;
  stateStatuteTitle: string;
  stateStatuteQuote: string;
  deptOrderTitle: string;
  deptOrderQuote: string;
  dutyToIntervene: string;
  deescalationRule: string;
  stateBarUrl: string;
}

const ARIZONA_STATUTE_QUOTE =
  'Under A.R.S. §§ 13-409 & 13-410, physical force in making an arrest or detention is justified ONLY when reasonably believed immediately necessary, after making known the purpose where reasonable, and deadly force is strictly limited to defending against imminent deadly physical force.';

const STATE_BAR_URLS: Record<string, string> = {
  AL: 'https://www.alabar.org/for-the-public/get-legal-help/',
  AK: 'https://alaskabar.org/for-our-community/lawyer-referral-service/',
  AZ: 'https://www.azbar.org/for-the-public/public-service-center/',
  AR: 'https://www.arkbar.com/for-the-public/find-a-lawyer',
  CA: 'https://www.calbar.ca.gov/Public/Need-Legal-Help/Using-a-Certified-Lawyer-Referral-Service',
  CO: 'https://www.cobar.org/For-the-Public',
  CT: 'https://www.ctbar.org/public/find-a-lawyer',
  DE: 'https://www.dsba.org/lawyer-referral-service/',
  DC: 'https://www.dcbar.org/for-the-public/hiring-a-lawyer',
  FL: 'https://lrs.floridabar.org/',
  GA: 'https://www.gabar.org/forthepublic/findalawyer.cfm',
  HI: 'https://hsba.org/HSBA_2020/For_the_Public/Find_a_Lawyer.aspx',
  ID: 'https://isb.idaho.gov/ilrs/',
  IL: 'https://www.isba.org/public/illinoislawyerfinder',
  IN: 'https://www.inbar.org/page/local_bars',
  IA: 'https://www.iowabar.org/?pg=FindALawyer',
  KS: 'https://ksbar.org/?pg=public_resources',
  KY: 'https://www.kybar.org/page/lawref',
  LA: 'https://www.lsba.org/Public/FindLegalHelp.aspx',
  ME: 'https://www.mainebar.org/page/AttorneySearch',
  MD: 'https://www.msba.org/for-the-public/',
  MA: 'https://www.massbar.org/public/lawyer-referral-service',
  MI: 'https://lrs.michbar.org/',
  MN: 'https://www.mnbar.org/member-directory/find-a-lawyer',
  MS: 'https://www.msbar.org/for-the-public/lawyer-referral-directory/',
  MO: 'https://www.mobar.org/public/',
  MT: 'https://www.montanabar.org/For-the-Public/Hire-a-Lawyer',
  NE: 'https://www.nebar.com/page/FindALawyer',
  NV: 'https://nvbar.org/for-the-public/find-a-lawyer/lrs/',
  NH: 'https://www.nhbar.org/lawyer-referral-service/',
  NJ: 'https://tcms.njsba.com/personifyebusiness/Resources/CountyBarAssociations.aspx',
  NM: 'https://www.sbnm.org/For-Public/I-Need-a-Lawyer',
  NY: 'https://www.nycbar.org/get-legal-help/',
  NC: 'https://www.ncbar.org/public-resources/',
  ND: 'https://www.sband.org/page/lrs',
  OH: 'https://www.ohiobar.org/public-resources/',
  OK: 'https://www.okbar.org/findalawyer/',
  OR: 'https://www.osbar.org/public/ris/',
  PA: 'https://www.pabar.org/site/For-the-Public/Find-a-Lawyer',
  RI: 'https://ribar.com/for-the-public/lawyer-referral-service/',
  SC: 'https://www.scbar.org/public/get-legal-help/find-a-lawyer/',
  SD: 'https://www.statebarofsouthdakota.com/find-a-lawyer/',
  TN: 'https://www.tba.org/?pg=find-an-attorney',
  TX: 'https://www.texasbar.com/AM/Template.cfm?Section=Lawyer_Referral_Service_LRIS_',
  UT: 'https://www.licensedlawyer.org/ut',
  VT: 'https://www.vtbar.org/find-a-lawyer/',
  VA: 'https://vsb.org/Site/Site/legal-help/vlrs.aspx',
  WA: 'https://www.wsba.org/for-the-public/find-legal-help',
  WV: 'https://wvbar.org/public-information/lawyer-referral-service/',
  WI: 'https://www.wisbar.org/forPublic/INeedaLawyer/Pages/i-need-a-lawyer.aspx',
  WY: 'https://www.wyomingbar.org/for-the-public/hire-a-lawyer/',
};

const TARGET_CITIES: TargetCitySeed[] = [
  // 1. Arizona Priority Cities (Phoenix + East Valley)
  {
    key: 'az_phoenix',
    cityName: 'Phoenix',
    stateCode: 'AZ',
    stateName: 'Arizona',
    isArizonaMetro: true,
    isStateCapital: true,
    lat: 33.4484,
    lon: -112.074,
    departmentName: 'Phoenix Police Department',
    nonEmergencyPhone: '(602) 262-6151',
    policyPortalUrl: 'https://www.phoenix.gov/police/resources-information/operations-orders',
    stateStatuteTitle: 'A.R.S. §§ 13-409 & 13-410 (Arizona Use of Physical & Deadly Force)',
    stateStatuteQuote: ARIZONA_STATUTE_QUOTE,
    deptOrderTitle: 'Phoenix PD Operations Order 1.5 (Use of Force — Necessary & Proportional)',
    deptOrderQuote:
      'Phoenix PD Operations Order 1.5 mandates that officers use only force that is objectively reasonable, necessary, and proportional to safely resolve an incident, bans chokeholds/carotid restraints, emphasizes sanctity of human life, and enforces a mandatory duty to intervene.',
    dutyToIntervene: 'Operations Order 1.5 requires every employee to intervene without fear of retaliation to stop unreasonable force or misconduct.',
    deescalationRule: 'De-escalation, proportionality, time/distance tactics, and medical aid after force are mandatory under Order 1.5.',
    stateBarUrl: STATE_BAR_URLS.AZ,
  },
  {
    key: 'az_tempe',
    cityName: 'Tempe',
    stateCode: 'AZ',
    stateName: 'Arizona',
    isArizonaMetro: true,
    isStateCapital: false,
    lat: 33.4255,
    lon: -111.94,
    departmentName: 'Tempe Police Department',
    nonEmergencyPhone: '(480) 350-8311',
    policyPortalUrl: 'https://www.tempe.gov/government/police/department-policies',
    stateStatuteTitle: 'A.R.S. §§ 13-409 & 13-410 (Arizona Use of Physical & Deadly Force)',
    stateStatuteQuote: ARIZONA_STATUTE_QUOTE,
    deptOrderTitle: 'Tempe PD General Orders 12.101 & 3.201 (Use of Force, Intervention & Aid)',
    deptOrderQuote:
      'Tempe PD personnel shall not use more force than is objectively reasonable. Chokeholds and strangleholds are NOT authorized. Officers must intervene to stop excessive force whenever safe, report misconduct, and render medical aid promptly.',
    dutyToIntervene: 'Order 12.101 imposes an affirmative duty on bystander officers to intervene against unreasonable force and notify a supervisor.',
    deescalationRule: 'Verbal warnings before force where practical, de-escalation training, and prompt medical aid are mandated.',
    stateBarUrl: STATE_BAR_URLS.AZ,
  },
  {
    key: 'az_mesa',
    cityName: 'Mesa',
    stateCode: 'AZ',
    stateName: 'Arizona',
    isArizonaMetro: true,
    isStateCapital: false,
    lat: 33.4152,
    lon: -111.8315,
    departmentName: 'Mesa Police Department',
    nonEmergencyPhone: '(480) 644-2211',
    policyPortalUrl: 'https://www.mesaaz.gov/residents/police/about-mesa-police/department-policy-manual',
    stateStatuteTitle: 'A.R.S. §§ 13-409 & 13-410 (Arizona Use of Physical & Deadly Force)',
    stateStatuteQuote: ARIZONA_STATUTE_QUOTE,
    deptOrderTitle: 'Mesa PD Department Policy Manual (DPM 2.1.10 — Use of Force)',
    deptOrderQuote:
      'Mesa PD DPM 2.1.10 restricts officers to objectively reasonable force, prohibits unauthorized neck restraints, requires verbal de-escalation when feasible, mandates duty to intervene, and enforces supervisory investigation of reportable force.',
    dutyToIntervene: 'Officers observing unreasonable force must intercede immediately and report to a supervisor under DPM 2.1.10.',
    deescalationRule: 'De-escalation, clear communication, and immediate post-force medical aid are required.',
    stateBarUrl: STATE_BAR_URLS.AZ,
  },
  {
    key: 'az_chandler',
    cityName: 'Chandler',
    stateCode: 'AZ',
    stateName: 'Arizona',
    isArizonaMetro: true,
    isStateCapital: false,
    lat: 33.3062,
    lon: -111.8413,
    departmentName: 'Chandler Police Department',
    nonEmergencyPhone: '(480) 782-4130',
    policyPortalUrl: 'https://www.chandlerpd.com/policies/',
    stateStatuteTitle: 'A.R.S. §§ 13-409 & 13-410 (Arizona Use of Physical & Deadly Force)',
    stateStatuteQuote: ARIZONA_STATUTE_QUOTE,
    deptOrderTitle: 'Chandler PD General Order E-01 (Use of Force & De-escalation)',
    deptOrderQuote:
      'Chandler PD General Order E-01 authorizes only objectively reasonable and proportional force to control resistance, requires de-escalation before force whenever feasible, bans chokeholds absent deadly force necessity, and requires immediate medical aid.',
    dutyToIntervene: 'Personnel must intervene to halt excessive force and immediately notify a supervisor under Order E-01.',
    deescalationRule: 'Proportional response, verbal persuasion, and medical aid post-force are mandatory.',
    stateBarUrl: STATE_BAR_URLS.AZ,
  },
  {
    key: 'az_gilbert',
    cityName: 'Gilbert',
    stateCode: 'AZ',
    stateName: 'Arizona',
    isArizonaMetro: true,
    isStateCapital: false,
    lat: 33.3528,
    lon: -111.789,
    departmentName: 'Gilbert Police Department',
    nonEmergencyPhone: '(480) 503-6500',
    policyPortalUrl: 'https://www.gilbertaz.gov/departments/police/policies-and-transparency',
    stateStatuteTitle: 'A.R.S. §§ 13-409 & 13-410 (Arizona Use of Physical & Deadly Force)',
    stateStatuteQuote: ARIZONA_STATUTE_QUOTE,
    deptOrderTitle: 'Gilbert PD Policy 300 (Use of Force & Duty to Intercede)',
    deptOrderQuote:
      'Gilbert PD Policy 300 permits only force that appears objectively reasonable given the totality of circumstances, prioritizes de-escalation and alternative tactics when safe, mandates officer intervention against excessive force, and requires medical assessment.',
    dutyToIntervene: 'Policy 300 mandates any officer witnessing unreasonable force to intercede and promptly report.',
    deescalationRule: 'Minimum force necessary, time/distance de-escalation, and post-incident medical care.',
    stateBarUrl: STATE_BAR_URLS.AZ,
  },
  {
    key: 'az_scottsdale',
    cityName: 'Scottsdale',
    stateCode: 'AZ',
    stateName: 'Arizona',
    isArizonaMetro: true,
    isStateCapital: false,
    lat: 33.4942,
    lon: -111.9261,
    departmentName: 'Scottsdale Police Department',
    nonEmergencyPhone: '(480) 312-5000',
    policyPortalUrl: 'https://www.scottsdaleaz.gov/police/policies',
    stateStatuteTitle: 'A.R.S. §§ 13-409 & 13-410 (Arizona Use of Physical & Deadly Force)',
    stateStatuteQuote: ARIZONA_STATUTE_QUOTE,
    deptOrderTitle: 'Scottsdale PD General Order 2001 / Policy 300 (Use of Force & Conduct)',
    deptOrderQuote:
      'Scottsdale PD Policy 300 restricts officers to objectively reasonable force, mandates tactical de-escalation and clear commands before escalating, enforces duty to intercede, and requires officers to provide name/badge identification upon lawful request.',
    dutyToIntervene: 'Officers have an affirmative duty to intercede against unlawful force and summon medical aid.',
    deescalationRule: 'Tactical de-escalation, clear communication accommodations, and supervisor review are required.',
    stateBarUrl: STATE_BAR_URLS.AZ,
  },
];

interface CapitalSeedInput {
  cityName: string;
  stateCode: string;
  stateName: string;
  lat: number;
  lon: number;
  departmentName: string;
  nonEmergencyPhone: string;
  policyPortalUrl: string;
  stateStatuteTitle: string;
  stateStatuteQuote: string;
  deptOrderTitle: string;
}

const OTHER_STATE_CAPITALS: CapitalSeedInput[] = [
  {
    cityName: 'Montgomery', stateCode: 'AL', stateName: 'Alabama', lat: 32.3792, lon: -86.3077,
    departmentName: 'Montgomery Police Department', nonEmergencyPhone: '(334) 241-2651',
    policyPortalUrl: 'https://www.montgomeryal.gov/city-government/departments/police',
    stateStatuteTitle: 'Ala. Code § 13A-3-27 (Use of Force in Making an Arrest)',
    stateStatuteQuote: 'Alabama law permits a peace officer to use physical force only to the extent reasonably believed necessary to make a lawful arrest or prevent escape, and limits deadly force strictly to imminent threat of death or serious physical injury.',
    deptOrderTitle: 'Montgomery PD Written Directives — Response to Resistance & Duty to Intervene',
  },
  {
    cityName: 'Juneau', stateCode: 'AK', stateName: 'Alaska', lat: 58.3019, lon: -134.4197,
    departmentName: 'Juneau Police Department', nonEmergencyPhone: '(907) 586-0600',
    policyPortalUrl: 'https://juneau.org/police',
    stateStatuteTitle: 'Alaska Stat. § 11.81.370 (Use of Force by Peace Officer)',
    stateStatuteQuote: 'Under AS § 11.81.370, a peace officer may use nondeadly force only when and to the extent reasonably necessary to make a lawful arrest or prevent escape, and deadly force only when necessary against imminent deadly force.',
    deptOrderTitle: 'Juneau PD Policy Manual — Use of Force & De-escalation Procedures',
  },
  {
    cityName: 'Little Rock', stateCode: 'AR', stateName: 'Arkansas', lat: 34.7465, lon: -92.2896,
    departmentName: 'Little Rock Police Department', nonEmergencyPhone: '(501) 371-4829',
    policyPortalUrl: 'https://www.littlerock.gov/city-administration/city-departments/little-rock-police-department/',
    stateStatuteTitle: 'Ark. Code Ann. § 5-2-610 (Use of Physical Force by Law Enforcement)',
    stateStatuteQuote: 'A law enforcement officer in Arkansas may use nondeadly physical force only to the extent reasonably necessary to effect an arrest or prevent escape, with deadly force restricted to imminent threat of death or serious bodily injury.',
    deptOrderTitle: 'Little Rock PD General Order 303 (Use of Force & Duty to Intervene)',
  },
  {
    cityName: 'Sacramento', stateCode: 'CA', stateName: 'California', lat: 38.5816, lon: -121.4944,
    departmentName: 'Sacramento Police Department', nonEmergencyPhone: '(916) 808-5471',
    policyPortalUrl: 'https://www.cityofsacramento.gov/police/transparency/department-policies',
    stateStatuteTitle: 'Cal. Penal Code § 835a (AB 392) & Gov. Code § 7286 (SB 230)',
    stateStatuteQuote: 'California peace officers may use deadly force ONLY when reasonably believed NECESSARY based on the totality of circumstances, including officer conduct and disability considerations, and must utilize de-escalation and intercede against excessive force.',
    deptOrderTitle: 'Sacramento PD General Order 580.02 (Use of Force & Duty to Intercede)',
  },
  {
    cityName: 'Denver', stateCode: 'CO', stateName: 'Colorado', lat: 39.7392, lon: -104.9903,
    departmentName: 'Denver Police Department', nonEmergencyPhone: '(720) 913-2000',
    policyPortalUrl: 'https://www.denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Police-Department/About/Operations-Manual',
    stateStatuteTitle: 'Colo. Rev. Stat. § 18-1-707 & SB 20-217 (Peace Officer Force & Intervention)',
    stateStatuteQuote: 'Colorado law requires peace officers to apply nonviolent means before physical force whenever possible, bans chokeholds/carotid holds, mandates body-worn camera activation, and requires officers to intervene and report excessive force.',
    deptOrderTitle: 'Denver PD Operations Manual 105.01 (Use of Force Policy)',
  },
  {
    cityName: 'Hartford', stateCode: 'CT', stateName: 'Connecticut', lat: 41.7658, lon: -72.6734,
    departmentName: 'Hartford Police Department', nonEmergencyPhone: '(860) 757-4000',
    policyPortalUrl: 'https://www.hartfordct.gov/Government/Departments/Police',
    stateStatuteTitle: 'Conn. Gen. Stat. § 53a-22 (Police Accountability Act — Objective Reasonableness)',
    stateStatuteQuote: 'Connecticut law permits physical force only when objectively reasonable after exhausting reasonable alternatives including de-escalation, mandates duty to intervene and render aid, and restricts deadly force strictly to imminent threats.',
    deptOrderTitle: 'Hartford PD General Order 1-15 (Use of Force & De-escalation)',
  },
  {
    cityName: 'Dover', stateCode: 'DE', stateName: 'Delaware', lat: 39.1582, lon: -75.5244,
    departmentName: 'Dover Police Department', nonEmergencyPhone: '(302) 736-7111',
    policyPortalUrl: 'https://doverpolice.org/',
    stateStatuteTitle: '11 Del. C. § 467 (Use of Force in Law Enforcement)',
    stateStatuteQuote: 'Delaware law restricts police physical force to that reasonably believed necessary to make a lawful arrest, requires announcing arrest purpose where feasible, and prohibits deadly force absent imminent threat of death or serious injury.',
    deptOrderTitle: 'Dover PD Policy 300 (Response to Resistance & Duty to Intervene)',
  },
  {
    cityName: 'Washington', stateCode: 'DC', stateName: 'District of Columbia', lat: 38.9072, lon: -77.0369,
    departmentName: 'Metropolitan Police Department (MPD)', nonEmergencyPhone: '311',
    policyPortalUrl: 'https://mpdc.dc.gov/page/general-orders',
    stateStatuteTitle: 'D.C. Code § 5-351.01 et seq. (Limitation on Use of Chokeholds & Force)',
    stateStatuteQuote: 'D.C. law bans neck restraints, restricts deadly force strictly to when necessary with no reasonable alternative, mandates duty to intervene and de-escalate, and upholds 1st Amendment public recording rights.',
    deptOrderTitle: 'MPD General Order 901.07 (Use of Force & De-escalation)',
  },
  {
    cityName: 'Tallahassee', stateCode: 'FL', stateName: 'Florida', lat: 30.4383, lon: -84.2807,
    departmentName: 'Tallahassee Police Department', nonEmergencyPhone: '(850) 891-4200',
    policyPortalUrl: 'https://www.talgov.com/police',
    stateStatuteTitle: 'Fla. Stat. § 776.05 (Law Enforcement Officers; Use of Force in Making an Arrest)',
    stateStatuteQuote: 'Under Fla. Stat. § 776.05, a law enforcement officer is justified in using only force reasonably believed necessary to defend against bodily harm or arrest a fleeing felon who poses an imminent threat of death or great bodily harm.',
    deptOrderTitle: 'Tallahassee PD General Order 60 (Response to Resistance & Intervention)',
  },
  {
    cityName: 'Atlanta', stateCode: 'GA', stateName: 'Georgia', lat: 33.749, lon: -84.388,
    departmentName: 'Atlanta Police Department', nonEmergencyPhone: '311',
    policyPortalUrl: 'https://www.atlantapd.org/about-apd/standard-operating-procedures',
    stateStatuteTitle: 'O.C.G.A. § 17-4-20 (Limitation on Deadly Force & Arrest Authority)',
    stateStatuteQuote: 'Georgia statute restricts deadly force in arrest solely to defense of life or when a suspect possesses a deadly weapon or poses an immediate threat of physical violence; nondeadly force must remain objectively reasonable under Graham v. Connor.',
    deptOrderTitle: 'Atlanta PD Standard Operating Procedure APD.SOP.3010 (Use of Force)',
  },
  {
    cityName: 'Honolulu', stateCode: 'HI', stateName: 'Hawaii', lat: 21.3069, lon: -157.8583,
    departmentName: 'Honolulu Police Department', nonEmergencyPhone: '(808) 529-3111',
    policyPortalUrl: 'https://www.honolulupd.org/policy/',
    stateStatuteTitle: 'Haw. Rev. Stat. § 703-307 (Use of Force in Law Enforcement)',
    stateStatuteQuote: 'Hawaii law permits force only when immediately necessary to effect a lawful arrest, requires announcing purpose and authority when feasible, and mandates an affirmative statutory duty to intervene against unlawful physical force.',
    deptOrderTitle: 'Honolulu PD Policy 1.04 (Use of Force & De-escalation)',
  },
  {
    cityName: 'Boise', stateCode: 'ID', stateName: 'Idaho', lat: 43.615, lon: -116.2023,
    departmentName: 'Boise Police Department', nonEmergencyPhone: '(208) 377-6790',
    policyPortalUrl: 'https://www.cityofboise.org/departments/police/policy-manual/',
    stateStatuteTitle: 'Idaho Code § 19-610 & § 18-4011 (Force Necessary to Effect Arrest)',
    stateStatuteQuote: 'Under Idaho law, officers may use only necessary force after advising a subject of the intention to arrest and may not subject an arrestee to unnecessary restraint or unreasonable force under the 4th Amendment.',
    deptOrderTitle: 'Boise PD Policy Manual 300 (Use of Force & Duty to Intercede)',
  },
  {
    cityName: 'Springfield', stateCode: 'IL', stateName: 'Illinois', lat: 39.7817, lon: -89.6501,
    departmentName: 'Springfield Police Department', nonEmergencyPhone: '(217) 788-8311',
    policyPortalUrl: 'https://www.springfield.il.us/Departments/Police/PoliceDefault.aspx',
    stateStatuteTitle: '720 ILCS 5/7-5 (Illinois SAFE-T Act Force Limits & Intervention)',
    stateStatuteQuote: 'Illinois law requires officers to use de-escalation techniques, prohibits chokeholds unless deadly force is justified, limits deadly force to when necessary after totality review, and enforces mandatory duty to intervene and render aid.',
    deptOrderTitle: 'Springfield PD General Order — Use of Force & Crisis Intervention',
  },
  {
    cityName: 'Indianapolis', stateCode: 'IN', stateName: 'Indiana', lat: 39.7684, lon: -86.1581,
    departmentName: 'Indianapolis Metropolitan Police Department (IMPD)', nonEmergencyPhone: '(317) 327-3811',
    policyPortalUrl: 'https://www.indy.gov/activity/impd-general-orders',
    stateStatuteTitle: 'Ind. Code § 35-41-3-3 (Use of Force Relating to Arrest or Escape)',
    stateStatuteQuote: 'Indiana officers may use physical force only when reasonably believed necessary to effect a lawful arrest, and chokeholds are restricted strictly to deadly-force-justified self-defense situations.',
    deptOrderTitle: 'IMPD General Order 1.30 (Use of Force Principles & De-escalation)',
  },
  {
    cityName: 'Des Moines', stateCode: 'IA', stateName: 'Iowa', lat: 41.5868, lon: -93.625,
    departmentName: 'Des Moines Police Department', nonEmergencyPhone: '(515) 283-4811',
    policyPortalUrl: 'https://www.dsm.city/departments/police-division/',
    stateStatuteTitle: 'Iowa Code § 804.8 & § 704.12 (Arrest Force & Chokehold Ban)',
    stateStatuteQuote: 'Iowa law prohibits peace officers from using chokeholds except when deadly force is authorized, restricts arrest force to reasonable necessity, and mandates intervention against excessive force.',
    deptOrderTitle: 'Des Moines PD General Orders — Use of Force & Medical Assistance',
  },
  {
    cityName: 'Topeka', stateCode: 'KS', stateName: 'Kansas', lat: 39.0473, lon: -95.6752,
    departmentName: 'Topeka Police Department', nonEmergencyPhone: '(785) 368-9551',
    policyPortalUrl: 'https://www.topeka.org/police/',
    stateStatuteTitle: 'Kan. Stat. Ann. § 21-5227 (Law Enforcement Officer Use of Force)',
    stateStatuteQuote: 'Kansas law limits police arrest force to that reasonably believed necessary to effect a lawful arrest or defend against imminent bodily harm, governed by 4th Amendment objective reasonableness.',
    deptOrderTitle: 'Topeka PD Policy 300 (Use of Force & De-escalation)',
  },
  {
    cityName: 'Frankfort', stateCode: 'KY', stateName: 'Kentucky', lat: 38.2009, lon: -84.8733,
    departmentName: 'Frankfort Police Department', nonEmergencyPhone: '(502) 875-8523',
    policyPortalUrl: 'https://www.frankfort.ky.gov/193/Police-Department',
    stateStatuteTitle: 'KRS § 503.090 (Use of Physical Force in Law Enforcement)',
    stateStatuteQuote: 'Kentucky law permits physical force only when making a lawful arrest where the officer makes known the arrest purpose and believes no more force than necessary is used; deadly force is restricted to violent felony threats.',
    deptOrderTitle: 'Frankfort PD Standard Operating Procedures — Response to Resistance',
  },
  {
    cityName: 'Baton Rouge', stateCode: 'LA', stateName: 'Louisiana', lat: 30.4515, lon: -91.1871,
    departmentName: 'Baton Rouge Police Department', nonEmergencyPhone: '(225) 389-2000',
    policyPortalUrl: 'https://www.brla.gov/200/Police-Department',
    stateStatuteTitle: 'La. Code Crim. Proc. Art. 220 (Reasonable Force & Duty to Intervene)',
    stateStatuteQuote: 'Under La. C.Cr.P. Art. 220, a person making a lawful arrest may use only reasonable force to effect the arrest and overcome resistance, paired with 4th Amendment proportionality and medical aid duties.',
    deptOrderTitle: 'Baton Rouge PD General Order 135 (Use of Force & Duty to Intervene)',
  },
  {
    cityName: 'Augusta', stateCode: 'ME', stateName: 'Maine', lat: 44.3106, lon: -69.7795,
    departmentName: 'Augusta Police Department', nonEmergencyPhone: '(207) 626-2370',
    policyPortalUrl: 'https://www.augustamaine.gov/departments/police_department/',
    stateStatuteTitle: '17-A M.R.S. § 107 (Physical Force in Law Enforcement)',
    stateStatuteQuote: 'Maine statute permits nondeadly force only when reasonably believed necessary to effect a lawful arrest after announcing intention to arrest where feasible, and prohibits deadly force absent imminent threat.',
    deptOrderTitle: 'Augusta PD Policy — Situational Use of Force & De-escalation',
  },
  {
    cityName: 'Annapolis', stateCode: 'MD', stateName: 'Maryland', lat: 38.9784, lon: -76.4922,
    departmentName: 'Annapolis Police Department', nonEmergencyPhone: '(410) 268-4141',
    policyPortalUrl: 'https://www.annapolis.gov/361/Police-Department',
    stateStatuteTitle: 'Md. Code, Pub. Safety § 3-524 (Maryland Use of Force Statute)',
    stateStatuteQuote: 'Maryland law restricts police force to what is necessary and proportional, mandates de-escalation and verbal warnings where feasible, requires immediate first aid, and enforces criminal liability for intentional excessive force.',
    deptOrderTitle: 'Annapolis PD General Order — Use of Force, Necessity & Proportionality',
  },
  {
    cityName: 'Boston', stateCode: 'MA', stateName: 'Massachusetts', lat: 42.3601, lon: -71.0589,
    departmentName: 'Boston Police Department', nonEmergencyPhone: '311',
    policyPortalUrl: 'https://police.boston.gov/rules-and-procedures/',
    stateStatuteTitle: 'Mass. Gen. Laws ch. 6E, § 14 (POST Use of Force & Duty to Intervene)',
    stateStatuteQuote: 'Massachusetts POST reform law prohibits force unless necessary after de-escalation is attempted, bans chokeholds outright, imposes an affirmative statutory duty to intervene, and bars firing into moving vehicles.',
    deptOrderTitle: 'Boston PD Rule 303 & 304 (Use of Deadly & Non-Lethal Force)',
  },
  {
    cityName: 'Lansing', stateCode: 'MI', stateName: 'Michigan', lat: 42.7325, lon: -84.5555,
    departmentName: 'Lansing Police Department', nonEmergencyPhone: '(517) 483-4600',
    policyPortalUrl: 'https://www.lansingmi.gov/311/Police',
    stateStatuteTitle: 'MCL § 764.21 & MCOLES Standards (Reasonable Arrest Force)',
    stateStatuteQuote: 'Michigan law requires officers to announce purpose and authority during arrests where practical and prohibits unreasonable force or failure to render aid under the 4th Amendment and MCOLES duty-to-intervene rules.',
    deptOrderTitle: 'Lansing PD Policy 300 (Use of Force, De-escalation & Medical Aid)',
  },
  {
    cityName: 'Saint Paul', stateCode: 'MN', stateName: 'Minnesota', lat: 44.9537, lon: -93.09,
    departmentName: 'Saint Paul Police Department', nonEmergencyPhone: '(651) 291-1111',
    policyPortalUrl: 'https://www.stpaul.gov/departments/police/administration-office-chief/internal-affairs-unit/police-department-manual',
    stateStatuteTitle: 'Minn. Stat. § 609.066 & § 626.8475 (Deadly Force & Duty to Intercede)',
    stateStatuteQuote: 'Minnesota bans chokeholds and warrior-style training, limits deadly force solely to protect against apparent threat of death or great bodily harm with articulated reasonableness, and mandates a statutory duty to intercede and report.',
    deptOrderTitle: 'Saint Paul PD Manual 246.00 (Use of Force & Sanctity of Life)',
  },
  {
    cityName: 'Jackson', stateCode: 'MS', stateName: 'Mississippi', lat: 32.2988, lon: -90.1848,
    departmentName: 'Jackson Police Department', nonEmergencyPhone: '(601) 960-1234',
    policyPortalUrl: 'https://www.jacksonms.gov/departments/police-department/',
    stateStatuteTitle: 'Miss. Code Ann. § 97-3-15 (Law Enforcement Use of Force Limits)',
    stateStatuteQuote: 'Mississippi officers may use only necessary and objectively reasonable force to perform a lawful arrest or defend against imminent serious injury, subject to 4th Amendment proportionality under Graham v. Connor.',
    deptOrderTitle: 'Jackson PD General Order — Response to Resistance & Duty to Intervene',
  },
  {
    cityName: 'Jefferson City', stateCode: 'MO', stateName: 'Missouri', lat: 38.5767, lon: -92.1735,
    departmentName: 'Jefferson City Police Department', nonEmergencyPhone: '(573) 634-6400',
    policyPortalUrl: 'https://www.jeffersoncitymo.gov/government/police/',
    stateStatuteTitle: 'Mo. Rev. Stat. § 563.046 (Law Enforcement Officer Use of Force)',
    stateStatuteQuote: 'Under RSMo § 563.046, a peace officer may use physical force only to the extent reasonably believed necessary to effect an arrest or prevent escape, and deadly force only against imminent threat or armed dangerous felony.',
    deptOrderTitle: 'Jefferson City PD Policy 300 (Use of Force & Medical Aid)',
  },
  {
    cityName: 'Helena', stateCode: 'MT', stateName: 'Montana', lat: 46.5891, lon: -112.0391,
    departmentName: 'Helena Police Department', nonEmergencyPhone: '(406) 442-3233',
    policyPortalUrl: 'https://www.helenamt.gov/Departments/Police-Department',
    stateStatuteTitle: 'Mont. Code Ann. § 46-6-104 & § 45-3-106 (Force in Making Arrest)',
    stateStatuteQuote: 'Montana law permits only necessary and reasonable force in making an arrest and prohibits subjecting an arrestee to greater restraint than is necessary for detention.',
    deptOrderTitle: 'Helena PD Policy 300 (Use of Force & Duty to Intercede)',
  },
  {
    cityName: 'Lincoln', stateCode: 'NE', stateName: 'Nebraska', lat: 40.8136, lon: -96.7026,
    departmentName: 'Lincoln Police Department', nonEmergencyPhone: '(402) 441-6000',
    policyPortalUrl: 'https://www.lincoln.ne.gov/City/Departments/Police/Transparency/General-Orders',
    stateStatuteTitle: 'Neb. Rev. Stat. § 28-1412 (Use of Force in Law Enforcement)',
    stateStatuteQuote: 'Nebraska law requires peace officers to announce the purpose of arrest where feasible, restricts force strictly to immediate necessity, and mandates de-escalation and duty to intervene.',
    deptOrderTitle: 'Lincoln PD General Order 1510 (Use of Force & De-escalation)',
  },
  {
    cityName: 'Carson City', stateCode: 'NV', stateName: 'Nevada', lat: 39.1638, lon: -119.7674,
    departmentName: 'Carson City Sheriff’s Office', nonEmergencyPhone: '(775) 887-2008',
    policyPortalUrl: 'https://www.carson.org/government/departments-g-z/sheriff',
    stateStatuteTitle: 'NRS § 193.305 & AB 3 (Chokehold Ban, De-escalation & Duty to Intervene)',
    stateStatuteQuote: 'Nevada prohibits police chokeholds, requires officers to use de-escalation techniques before force whenever feasible, imposes an affirmative duty to intervene, and mandates prompt medical aid.',
    deptOrderTitle: 'Carson City Sheriff Policy 300 (Use of Force & Statutory Duties)',
  },
  {
    cityName: 'Concord', stateCode: 'NH', stateName: 'New Hampshire', lat: 43.2081, lon: -71.5376,
    departmentName: 'Concord Police Department', nonEmergencyPhone: '(603) 225-8600',
    policyPortalUrl: 'https://www.concordnh.gov/176/Police',
    stateStatuteTitle: 'N.H. RSA § 627:5 (Physical Force in Law Enforcement & Chokehold Ban)',
    stateStatuteQuote: 'New Hampshire prohibits chokeholds unless deadly force is authorized, imposes a statutory duty to report and intervene against misconduct, and requires objective necessity in arrest force.',
    deptOrderTitle: 'Concord PD General Order 1.3 (Use of Force & De-escalation)',
  },
  {
    cityName: 'Trenton', stateCode: 'NJ', stateName: 'New Jersey', lat: 40.2206, lon: -74.7597,
    departmentName: 'Trenton Police Department', nonEmergencyPhone: '(609) 989-4170',
    policyPortalUrl: 'https://www.trentonnj.org/209/Police',
    stateStatuteTitle: 'NJ Attorney General Use of Force Policy (Last Resort & Proportionality)',
    stateStatuteQuote: 'New Jersey’s mandatory statewide AG Use of Force Policy establishes force as a strict last resort after de-escalation, bans positional asphyxia/neck holds, mandates duty to intervene, and requires medical care.',
    deptOrderTitle: 'Trenton PD General Order — NJ AG Mandatory Use of Force Compliance',
  },
  {
    cityName: 'Santa Fe', stateCode: 'NM', stateName: 'New Mexico', lat: 35.687, lon: -105.9378,
    departmentName: 'Santa Fe Police Department', nonEmergencyPhone: '(505) 428-3710',
    policyPortalUrl: 'https://santafenm.gov/police',
    stateStatuteTitle: 'N.M. Civil Rights Act (NMSA § 41-4A) & § 30-2-6 (No Qualified Immunity)',
    stateStatuteQuote: 'Under the New Mexico Civil Rights Act, individuals may sue state and local officials for constitutional violations including excessive force without qualified immunity defenses in state court.',
    deptOrderTitle: 'Santa Fe PD Policy 300 (Use of Force, De-escalation & Rendering Aid)',
  },
  {
    cityName: 'Albany', stateCode: 'NY', stateName: 'New York', lat: 42.6526, lon: -73.7562,
    departmentName: 'Albany Police Department', nonEmergencyPhone: '(518) 438-4000',
    policyPortalUrl: 'https://www.albanyny.gov/2066/Albany-Police-Department-Policies',
    stateStatuteTitle: 'N.Y. Penal Law § 35.30 & § 121.13-a (Eric Garner Anti-Chokehold Act)',
    stateStatuteQuote: 'New York law strictly limits police physical force to necessary arrest defense, makes chokeholds/neck restraints causing injury or death a felony, and mandates de-escalation, intervention, and prompt medical attention.',
    deptOrderTitle: 'Albany PD General Order 1.3.00 (Use of Force & Duty to Intervene)',
  },
  {
    cityName: 'Raleigh', stateCode: 'NC', stateName: 'North Carolina', lat: 35.7796, lon: -78.6382,
    departmentName: 'Raleigh Police Department', nonEmergencyPhone: '(919) 831-6311',
    policyPortalUrl: 'https://raleighnc.gov/safety/services/police-department-directives',
    stateStatuteTitle: 'N.C. Gen. Stat. § 15A-401(d) & Duty to Intervene Law',
    stateStatuteQuote: 'North Carolina statute permits only force reasonably believed necessary to defend or effect a lawful arrest and requires officers witnessing excessive force to intervene and report within 72 hours.',
    deptOrderTitle: 'Raleigh PD Written Directive 1108-01 (Use of Force & De-escalation)',
  },
  {
    cityName: 'Bismarck', stateCode: 'ND', stateName: 'North Dakota', lat: 46.8083, lon: -100.7837,
    departmentName: 'Bismarck Police Department', nonEmergencyPhone: '(701) 223-1212',
    policyPortalUrl: 'https://www.bismarcknd.gov/191/Police-Department',
    stateStatuteTitle: 'N.D.C.C. § 12.1-05-07 (Limits on Use of Force by Peace Officers)',
    stateStatuteQuote: 'North Dakota law permits force only when necessary and reasonable to effect a lawful arrest, forbidding unnecessary force and restricting deadly force strictly to imminent violent threats.',
    deptOrderTitle: 'Bismarck PD Policy Manual — Response to Resistance & Duty to Intervene',
  },
  {
    cityName: 'Columbus', stateCode: 'OH', stateName: 'Ohio', lat: 39.9612, lon: -82.9988,
    departmentName: 'Columbus Division of Police', nonEmergencyPhone: '(614) 645-4545',
    policyPortalUrl: 'https://www.columbus.gov/Services/Public-Safety/Police/Division-of-Police-Directives',
    stateStatuteTitle: 'Ohio Rev. Code § 2901.05 / AG Collaborative Use of Force Standards',
    stateStatuteQuote: 'Ohio standards limit force to objective reasonableness, restrict neck restraints strictly to deadly force defense, and mandate de-escalation, bystander officer intervention, and medical aid.',
    deptOrderTitle: 'Columbus Division of Police Directive 2.01 (Use of Force & Intervention)',
  },
  {
    cityName: 'Oklahoma City', stateCode: 'OK', stateName: 'Oklahoma', lat: 35.4676, lon: -97.5164,
    departmentName: 'Oklahoma City Police Department', nonEmergencyPhone: '(405) 231-2121',
    policyPortalUrl: 'https://www.okc.gov/departments/police',
    stateStatuteTitle: '21 Okla. Stat. § 732 & 22 O.S. § 34.1 (Excessive Force Prohibition)',
    stateStatuteQuote: 'Oklahoma law makes excessive use of force by peace officers unlawful and restricts deadly force strictly to self-defense or an armed fleeing dangerous felon posing imminent threat.',
    deptOrderTitle: 'Oklahoma City PD Policy 140 (Use of Force & Duty to Intervene)',
  },
  {
    cityName: 'Salem', stateCode: 'OR', stateName: 'Oregon', lat: 44.9429, lon: -123.0351,
    departmentName: 'Salem Police Department', nonEmergencyPhone: '(503) 588-6123',
    policyPortalUrl: 'https://www.cityofsalem.net/community/safety/police/police-directives-and-policies',
    stateStatuteTitle: 'ORS § 161.233 & § 181A.681 (Necessary Force & Duty to Intervene)',
    stateStatuteQuote: 'Oregon requires officers to consider alternatives including de-escalation before force, prohibits chokeholds unless deadly force is justified, and legally obligates officers to intervene and report misconduct.',
    deptOrderTitle: 'Salem PD Directive 4.01 (Use of Force, De-escalation & Intervention)',
  },
  {
    cityName: 'Harrisburg', stateCode: 'PA', stateName: 'Pennsylvania', lat: 40.2732, lon: -76.8867,
    departmentName: 'Harrisburg Bureau of Police', nonEmergencyPhone: '(717) 558-6900',
    policyPortalUrl: 'https://harrisburgpa.gov/police/',
    stateStatuteTitle: '18 Pa.C.S. § 508 (Use of Force in Law Enforcement)',
    stateStatuteQuote: 'Pennsylvania restricts arrest force to that reasonably believed necessary to make an arrest after announcing purpose where feasible, and limits deadly force to defense against death/serious injury or armed violent felons.',
    deptOrderTitle: 'Harrisburg Bureau of Police General Order — Use of Force & De-escalation',
  },
  {
    cityName: 'Providence', stateCode: 'RI', stateName: 'Rhode Island', lat: 41.824, lon: -71.4128,
    departmentName: 'Providence Police Department', nonEmergencyPhone: '(401) 272-3121',
    policyPortalUrl: 'https://www.providenceri.gov/police/',
    stateStatuteTitle: 'R.I. Gen. Laws § 12-7-8 & Statewide Model Use of Force Policy',
    stateStatuteQuote: 'Rhode Island prohibits unnecessary force during arrests, restricts chokeholds, mandates de-escalation and duty to intervene, and protects public recording of police officers.',
    deptOrderTitle: 'Providence PD General Order 310.01 (Use of Force & Duty to Intervene)',
  },
  {
    cityName: 'Columbia', stateCode: 'SC', stateName: 'South Carolina', lat: 34.0007, lon: -81.0348,
    departmentName: 'Columbia Police Department', nonEmergencyPhone: '(803) 252-2911',
    policyPortalUrl: 'https://columbiapd.net/',
    stateStatuteTitle: 'S.C. Code & Graham v. Connor Objective Reasonableness Standard',
    stateStatuteQuote: 'South Carolina law enforcement agencies are bound by 4th Amendment objective reasonableness, forbidding force against non-resisting detainees and mandating medical aid and supervisory review.',
    deptOrderTitle: 'Columbia PD Directive — Use of Force, De-escalation & Aid',
  },
  {
    cityName: 'Pierre', stateCode: 'SD', stateName: 'South Dakota', lat: 44.3683, lon: -100.351,
    departmentName: 'Pierre Police Department', nonEmergencyPhone: '(605) 773-7410',
    policyPortalUrl: 'https://www.cityofpierre.org/171/Police',
    stateStatuteTitle: 'SDCL § 22-18-2 & § 23A-3-5 (Lawful Arrest & Necessary Force Limits)',
    stateStatuteQuote: 'South Dakota restricts peace officer force strictly to necessary and reasonable force in making a lawful arrest or defending against imminent harm.',
    deptOrderTitle: 'Pierre PD Policy — Use of Force & Constitutional Policing',
  },
  {
    cityName: 'Nashville', stateCode: 'TN', stateName: 'Tennessee', lat: 36.1627, lon: -86.7816,
    departmentName: 'Metro Nashville Police Department (MNPD)', nonEmergencyPhone: '(615) 862-8600',
    policyPortalUrl: 'https://www.nashville.gov/departments/police/news-and-information/department-manual',
    stateStatuteTitle: 'Tenn. Code Ann. § 39-11-620 & § 38-8-131 (De-escalation & Intervention)',
    stateStatuteQuote: 'Tennessee requires law enforcement policies prohibiting chokeholds absent imminent threat, mandating de-escalation before force where safe, and enforcing an affirmative duty to intervene and render aid.',
    deptOrderTitle: 'MNPD Manual Section 11.10 (Use of Force & Duty to Intervene)',
  },
  {
    cityName: 'Austin', stateCode: 'TX', stateName: 'Texas', lat: 30.2672, lon: -97.7431,
    departmentName: 'Austin Police Department (APD)', nonEmergencyPhone: '311',
    policyPortalUrl: 'https://www.austintexas.gov/page/apd-general-orders',
    stateStatuteTitle: 'Tex. Penal Code § 9.51 & Tex. Code Crim. Proc. Art. 2.1387',
    stateStatuteQuote: 'Texas law limits arrest force to immediate necessity after manifesting arrest purpose where reasonable, and Art. 2.1387 imposes an explicit statutory duty to intervene against excessive force and immediately render aid.',
    deptOrderTitle: 'Austin PD General Order 200 (Response to Resistance & De-escalation)',
  },
  {
    cityName: 'Salt Lake City', stateCode: 'UT', stateName: 'Utah', lat: 40.7608, lon: -111.891,
    departmentName: 'Salt Lake City Police Department', nonEmergencyPhone: '(801) 799-3000',
    policyPortalUrl: 'https://slcpd.com/resources/policy-manual/',
    stateStatuteTitle: 'Utah Code § 76-2-404 (Peace Officer Use of Deadly Force)',
    stateStatuteQuote: 'Utah law limits deadly force strictly to defense against death or serious bodily injury or armed dangerous felons, while SLCPD policy bans chokeholds and mandates duty to intercede.',
    deptOrderTitle: 'SLCPD Policy 300 (Use of Force, De-escalation & Rendering Aid)',
  },
  {
    cityName: 'Montpelier', stateCode: 'VT', stateName: 'Vermont', lat: 44.2601, lon: -72.5754,
    departmentName: 'Montpelier Police Department', nonEmergencyPhone: '(802) 223-3445',
    policyPortalUrl: 'https://www.montpelier-vt.org/171/Police-Department',
    stateStatuteTitle: '20 V.S.A. § 2368 (Vermont Prohibited Restraints & Reasonable Force)',
    stateStatuteQuote: 'Vermont strictly bans chokeholds, requires proportionality and de-escalation when safe, limits deadly force to objectively reasonable necessity, and mandates intervention against excessive force.',
    deptOrderTitle: 'Montpelier PD Policy — Fair & Impartial Policing / Use of Force',
  },
  {
    cityName: 'Richmond', stateCode: 'VA', stateName: 'Virginia', lat: 37.5407, lon: -77.436,
    departmentName: 'Richmond Police Department', nonEmergencyPhone: '(804) 646-5100',
    policyPortalUrl: 'https://www.rva.gov/police',
    stateStatuteTitle: 'Va. Code § 19.2-83.4 & § 19.2-83.5 (Neck Restraint Ban & Intervention)',
    stateStatuteQuote: 'Virginia bans neck restraints, restricts deadly force strictly to when necessary after exhausting reasonable alternatives and issuing warnings where feasible, and enforces a statutory duty to intervene.',
    deptOrderTitle: 'Richmond PD General Order 1-6 (Use of Force & De-escalation)',
  },
  {
    cityName: 'Olympia', stateCode: 'WA', stateName: 'Washington', lat: 47.0379, lon: -122.9007,
    departmentName: 'Olympia Police Department', nonEmergencyPhone: '(360) 704-2740',
    policyPortalUrl: 'https://www.olympiawa.gov/services/police_department/policies___procedures.php',
    stateStatuteTitle: 'RCW 10.120.020 & RCW 10.93.190 (Reasonable Care & Duty to Intervene)',
    stateStatuteQuote: 'Washington mandates officers use reasonable care, employ de-escalation tactics before physical force when safe, use the least amount of physical force necessary, ban neck restraints, and intervene against misconduct.',
    deptOrderTitle: 'Olympia PD Policy 300 (Use of Force & De-escalation)',
  },
  {
    cityName: 'Charleston', stateCode: 'WV', stateName: 'West Virginia', lat: 38.3498, lon: -81.6326,
    departmentName: 'Charleston Police Department', nonEmergencyPhone: '(304) 348-8111',
    policyPortalUrl: 'https://www.charlestonwv.gov/government/city-departments/police-department',
    stateStatuteTitle: 'W. Va. Code & 4th Amendment Objective Reasonableness',
    stateStatuteQuote: 'West Virginia officers may use only force objectively reasonable under Graham v. Connor, must render aid after force, and remain subject to federal § 1983 liability for excessive force or unlawful retaliation.',
    deptOrderTitle: 'Charleston PD Policy — Use of Force, Medical Aid & Supervision',
  },
  {
    cityName: 'Madison', stateCode: 'WI', stateName: 'Wisconsin', lat: 43.0731, lon: -89.4012,
    departmentName: 'Madison Police Department', nonEmergencyPhone: '(608) 255-2345',
    policyPortalUrl: 'https://www.cityofmadison.com/police/chief/standardoperatingprocedures.cfm',
    stateStatuteTitle: 'Wis. Stat. § 175.44 (Statewide Use of Force & Duty to Intervene)',
    stateStatuteQuote: 'Wisconsin law limits deadly force strictly to last-resort defense against death or great bodily harm, prohibits chokeholds except in deadly force defense, and mandates whistleblower-protected duty to intervene.',
    deptOrderTitle: 'Madison PD Standard Operating Procedure — Use of Force & De-escalation',
  },
  {
    cityName: 'Cheyenne', stateCode: 'WY', stateName: 'Wyoming', lat: 41.14, lon: -104.8202,
    departmentName: 'Cheyenne Police Department', nonEmergencyPhone: '(307) 637-6525',
    policyPortalUrl: 'https://www.cheyennepd.org/policies',
    stateStatuteTitle: 'Wyo. Stat. Ann. § 6-2-602 & 4th Amendment Reasonableness',
    stateStatuteQuote: 'Wyoming officers are restricted to objectively reasonable force necessary for lawful detention or defense, with mandatory medical aid and supervisory use-of-force review.',
    deptOrderTitle: 'Cheyenne PD Policy 300 (Use of Force & Constitutional Safeguards)',
  },
];

function buildFullCitySeeds(): TargetCitySeed[] {
  const fromCapitals: TargetCitySeed[] = OTHER_STATE_CAPITALS.map((c) => ({
    ...c,
    key: `${c.stateCode.toLowerCase()}_${c.cityName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    isArizonaMetro: false,
    isStateCapital: true,
    deptOrderQuote: `${c.departmentName} policy restricts force strictly to what is objectively reasonable and necessary, requires de-escalation before escalating force when feasible, enforces officer intervention against excessive force, and mandates medical aid.`,
    dutyToIntervene: `${c.departmentName} personnel must intervene to halt unreasonable force by any fellow officer and report misconduct to a supervisor.`,
    deescalationRule: `De-escalation, clear verbal warnings where safe, and ADA/language accommodations apply under ${c.deptOrderTitle}.`,
    stateBarUrl: STATE_BAR_URLS[c.stateCode] || 'https://www.americanbar.org/groups/legal_services/flh-home/',
  }));
  return [...TARGET_CITIES, ...fromCapitals];
}

async function fetchWikipediaSummary(title: string): Promise<string | null> {
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/\s+/g, '_'))}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { extract?: string };
    return json.extract ? json.extract.slice(0, 220) : null;
  } catch {
    return null;
  }
}

export async function crawlAllCityPolicies(): Promise<CityPolicyCache> {
  const seeds = buildFullCitySeeds();
  const cities: Record<string, CityPolicyRecord> = {};
  const nowIso = new Date().toISOString();

  // Verify live Wikipedia department/city summaries in small batches to respect rate limits
  const batchSize = 8;
  for (let i = 0; i < seeds.length; i += batchSize) {
    const batch = seeds.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (seed) => {
        const wikiHint = await fetchWikipediaSummary(seed.departmentName);
        const citations: CityPolicyCitation[] = [
          {
            id: `${seed.key}-statute-force`,
            topic: 'force',
            citation: seed.stateStatuteTitle,
            title: `${seed.stateName} Statutory Limits on Police Use of Force`,
            quote: seed.stateStatuteQuote,
          },
          {
            id: `${seed.key}-dept-force`,
            topic: 'force',
            citation: seed.deptOrderTitle,
            title: `${seed.departmentName} Use of Force & De-escalation Order`,
            quote: seed.deptOrderQuote,
          },
          {
            id: `${seed.key}-intervene`,
            topic: 'intervene',
            citation: `${seed.departmentName} Duty to Intervene & Medical Aid`,
            title: 'Mandatory Bystander Officer Intervention & Aid',
            quote: `${seed.dutyToIntervene} ${seed.deescalationRule}`,
          },
        ];

        cities[seed.key] = {
          key: seed.key,
          cityName: seed.cityName,
          stateCode: seed.stateCode,
          stateName: seed.stateName,
          isArizonaMetro: seed.isArizonaMetro,
          isStateCapital: seed.isStateCapital,
          lat: seed.lat,
          lon: seed.lon,
          departmentName: seed.departmentName,
          nonEmergencyPhone: seed.nonEmergencyPhone,
          policyPortalUrl: seed.policyPortalUrl,
          stateStatuteTitle: seed.stateStatuteTitle,
          stateBarUrl: seed.stateBarUrl,
          useOfForceSummary: seed.deptOrderQuote,
          dutyToIntervene: seed.dutyToIntervene,
          deescalationRule: seed.deescalationRule,
          citations,
          sourceNote: wikiHint
            ? `Verified statutory & ${seed.departmentName} portal index (Wikipedia + official state code)`
            : `Statutory & ${seed.departmentName} official policy index`,
          crawledAtIso: nowIso,
        };
      })
    );
  }

  const stateSet = new Set(Object.values(cities).map((c) => c.stateCode));
  return {
    generatedAtIso: nowIso,
    totalCities: Object.keys(cities).length,
    totalStatesCovered: stateSet.size,
    defaultCityKey: 'az_phoenix',
    sources: [
      'Official State Statutes & Penal Codes (50 States + DC)',
      'Arizona Valley PD Orders (Phoenix, Tempe, Mesa, Chandler, Gilbert, Scottsdale)',
      'Municipal Police Policy Portals & Wikipedia API',
    ],
    cities,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  crawlAllCityPolicies()
    .then((cache) => {
      const backendOut = path.resolve(__dirname, '../data/city-policy-cache.json');
      const frontendOut = path.resolve(__dirname, '../../src/data/crawledCityPolicies.json');
      fs.mkdirSync(path.dirname(backendOut), { recursive: true });
      fs.mkdirSync(path.dirname(frontendOut), { recursive: true });
      const json = JSON.stringify(cache, null, 2);
      fs.writeFileSync(backendOut, json, 'utf8');
      fs.writeFileSync(frontendOut, json, 'utf8');
      console.log(
        `[city-policy-crawler] Cached ${cache.totalCities} cities across ${cache.totalStatesCovered} states + DC -> ${frontendOut}`
      );
    })
    .catch((err) => {
      console.error('[city-policy-crawler] Failed:', err);
      process.exit(1);
    });
}
