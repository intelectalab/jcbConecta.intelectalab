import { obtenerEmpresa } from '../services/empresas'
import useRecurso from './useRecurso'

export default function useEmpresa(tipo, id) {
  return useRecurso(() => obtenerEmpresa(tipo, id), [tipo, id])
}
