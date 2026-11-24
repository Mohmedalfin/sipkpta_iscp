import { createContext, useContext } from 'react';

const AcademicStageContext = createContext('KP');

export function IscpStage({ children }) {
  return <AcademicStageContext.Provider value="ISCP">{children}</AcademicStageContext.Provider>;
}

export function useAcademicStage() {
  return useContext(AcademicStageContext);
}
