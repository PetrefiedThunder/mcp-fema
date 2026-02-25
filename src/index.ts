#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({ name: "mcp-fema", version: "1.0.0" });
const BASE = "https://www.fema.gov/api/open/v2";

async function fema(path: string, params: Record<string, string> = {}) {
  const url = new URL(`${BASE}${path}`);
  for (const [k, v] of Object.entries(params)) if (v) url.searchParams.set(k, v);
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`FEMA API ${res.status}: ${await res.text()}`);
  return res.json();
}

server.tool("disaster_declarations", "Search FEMA disaster declarations", {
  state: z.string().optional().describe("Two-letter state code"),
  disaster_type: z.enum(["DR", "EM", "FM", "FS"]).optional().describe("DR=Major Disaster, EM=Emergency, FM=Fire Management, FS=Fire Suppression"),
  year: z.string().optional().describe("Declaration year"),
  incident_type: z.string().optional().describe("e.g., Hurricane, Flood, Fire, Tornado, Earthquake"),
  limit: z.number().default(10),
}, async ({ state, disaster_type, year, incident_type, limit }) => {
  const filters: string[] = [];
  if (state) filters.push(`state eq '${state}'`);
  if (disaster_type) filters.push(`declarationType eq '${disaster_type}'`);
  if (year) filters.push(`fyDeclared eq '${year}'`);
  if (incident_type) filters.push(`incidentType eq '${incident_type}'`);
  const params: Record<string, string> = { $top: String(limit), $orderby: "declarationDate desc" };
  if (filters.length) params.$filter = filters.join(" and ");
  const data = await fema("/DisasterDeclarationsSummaries", params);
  return { content: [{ type: "text", text: JSON.stringify(data.DisasterDeclarationsSummaries || data, null, 2) }] };
});

server.tool("public_assistance", "Get FEMA public assistance funded projects", {
  state: z.string().optional(),
  disaster_number: z.string().optional(),
  limit: z.number().default(10),
}, async ({ state, disaster_number, limit }) => {
  const filters: string[] = [];
  if (state) filters.push(`state eq '${state}'`);
  if (disaster_number) filters.push(`disasterNumber eq ${disaster_number}`);
  const params: Record<string, string> = { $top: String(limit) };
  if (filters.length) params.$filter = filters.join(" and ");
  const data = await fema("/PublicAssistanceFundedProjectsDetails", params);
  return { content: [{ type: "text", text: JSON.stringify(data.PublicAssistanceFundedProjectsDetails || data, null, 2) }] };
});

server.tool("individual_assistance", "Get FEMA individual assistance applications", {
  state: z.string().optional(),
  disaster_number: z.string().optional(),
  county: z.string().optional(),
  limit: z.number().default(10),
}, async ({ state, disaster_number, county, limit }) => {
  const filters: string[] = [];
  if (state) filters.push(`damagedStateAbbreviation eq '${state}'`);
  if (disaster_number) filters.push(`disasterNumber eq ${disaster_number}`);
  if (county) filters.push(`damagedCounty eq '${county}'`);
  const params: Record<string, string> = { $top: String(limit) };
  if (filters.length) params.$filter = filters.join(" and ");
  const data = await fema("/HousingAssistanceOwners", params);
  return { content: [{ type: "text", text: JSON.stringify(data.HousingAssistanceOwners || data, null, 2) }] };
});

server.tool("hazard_mitigation_grants", "Search FEMA Hazard Mitigation Grant Program", {
  state: z.string().optional(),
  program_area: z.string().optional().describe("e.g., 'Acquisition', 'Elevation', 'Drainage'"),
  limit: z.number().default(10),
}, async ({ state, program_area, limit }) => {
  const filters: string[] = [];
  if (state) filters.push(`state eq '${state}'`);
  if (program_area) filters.push(`programArea eq '${program_area}'`);
  const params: Record<string, string> = { $top: String(limit) };
  if (filters.length) params.$filter = filters.join(" and ");
  const data = await fema("/HazardMitigationAssistanceMitigations", params);
  return { content: [{ type: "text", text: JSON.stringify(data.HazardMitigationAssistanceMitigations || data, null, 2) }] };
});

server.tool("flood_insurance", "Get National Flood Insurance Program data", {
  state: z.string().optional(),
  county: z.string().optional(),
  limit: z.number().default(10),
}, async ({ state, county, limit }) => {
  const filters: string[] = [];
  if (state) filters.push(`state eq '${state}'`);
  if (county) filters.push(`countyCode eq '${county}'`);
  const params: Record<string, string> = { $top: String(limit) };
  if (filters.length) params.$filter = filters.join(" and ");
  const data = await fema("/FimaNfipPolicies", params);
  return { content: [{ type: "text", text: JSON.stringify(data.FimaNfipPolicies || data, null, 2) }] };
});

const transport = new StdioServerTransport();
await server.connect(transport);
