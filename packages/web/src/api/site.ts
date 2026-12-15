import type { Config } from '@panmi/shared'
import { request } from './http'

export const getPublicConfig = () => request<Config>('/config/public')
