import { createContext, useContext } from 'react';

const AcademicStageContext = createContext('KP');

export function AcademicStageProvider({ stage, children }) {
  return <AcademicStageContext.Provider value={stage}>{children}</AcademicStageContext.Provider>;
}

export function IscpStage({ children }) {
  return <AcademicStageProvider stage="ISCP">{children}</AcademicStageProvider>;
}

export function useAcademicStage() {
  return useContext(AcademicStageContext);
}
