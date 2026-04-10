/**
 * Web4 Layer 2 — Signature-Chain Smart Contracts
 * 
 * L1 = Signature Chain (gasless EIP-712 signatures linked cryptographically)
 * L2 = Smart contracts executed client-side, anchored to L1 via state roots
 * 
 * Ethereum L2 analogy:
 * - ETH L2: Execute off-chain → post proof on-chain
 * - Web4 L2: Execute contract logic client-side → anchor state root to signature chain
 * 
 * A "contract" is a set of typed conditions + state transitions.
 * Every state change is signed (EIP-712), creating a sub-chain.
 * Periodic state roots are anchored to the L1 signature chain.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

import { ethers } from "ethers";
import { storeHash, SYSTEM_SIGNER, hashActivity } from "./gasless-text";
import { emitWeb4Change } from "./web4-events";

// ── Types ──

export type ContractStatus = "draft" | "deployed" | "active" | "paused" | "terminated";

export interface W4Condition {
  field: string;
  operator: "eq" | "neq" | "gt" | "lt" | "gte" | "lte" | "contains" | "exists";
  value: string | number | boolean;
}

export interface W4StateTransition {
  from: string;
  to: string;
  conditions: W4Condition[];
  action: string; // human-readable description
}

export interface W4ContractDefinition {
  name: string;
  version: string;
  description: string;
  author: string; // address or identity hash
  states: string[];
  initialState: string;
  transitions: W4StateTransition[];
  variables: Record<string, { type: "string" | "number" | "boolean" | "address"; default: string | number | boolean }>;
}

export interface W4ContractInstance {
  contractId: string;       // hash of definition
  definitionHash: string;   // integrity check
  deployedAt: number;
  deploySignature: string;  // EIP-712 deploy signature
  currentState: string;
  variables: Record<string, string | number | boolean>;
  stateHistory: W4StateChange[];
  l1Anchors: W4L1Anchor[];  // state roots anchored to L1
  status: ContractStatus;
}

export interface W4StateChange {
  index: number;
  prevHash: string;
  fromState: string;
  toState: string;
  transitionAction: string;
  variables: Record<string, string | number | boolean>;
  timestamp: number;
  signature: string;
  hash: string;
}

export interface W4L1Anchor {
  stateRoot: string;        // hash of current contract state
  blockRange: [number, number]; // state change indices covered
  l1Signature: string;      // signature on L1 chain
  l1SigHash: string;
  anchoredAt: number;
}

// ── Storage ──

const CONTRACTS_KEY = "web4_l2_contracts";
const INSTANCES_KEY = "web4_l2_instances";

function loadContracts(): W4ContractDefinition[] {
  try { return JSON.parse(localStorage.getItem(CONTRACTS_KEY) || "[]"); } catch { return []; }
}
function saveContracts(c: W4ContractDefinition[]) {
  localStorage.setItem(CONTRACTS_KEY, JSON.stringify(c));
}
function loadInstances(): W4ContractInstance[] {
  try { return JSON.parse(localStorage.getItem(INSTANCES_KEY) || "[]"); } catch { return []; }
}
function saveInstances(i: W4ContractInstance[]) {
  localStorage.setItem(INSTANCES_KEY, JSON.stringify(i.slice(-100)));
  emitWeb4Change({ source: "contracts", entity: "instances" });
}

// ── Contract Hashing ──

export function hashContractDefinition(def: W4ContractDefinition): string {
  const canonical = JSON.stringify({
    name: def.name,
    version: def.version,
    states: def.states,
    initialState: def.initialState,
    transitions: def.transitions,
    variables: def.variables,
  });
  return ethers.utils.id(canonical);
}

function hashStateChange(change: Omit<W4StateChange, "hash" | "signature">): string {
  return ethers.utils.id(
    `${change.index}|${change.prevHash}|${change.fromState}|${change.toState}|${change.transitionAction}|${JSON.stringify(change.variables)}|${change.timestamp}`
  );
}

function computeStateRoot(instance: W4ContractInstance): string {
  return ethers.utils.id(
    `${instance.contractId}|${instance.currentState}|${JSON.stringify(instance.variables)}|${instance.stateHistory.length}`
  );
}

// ── Public API ──

/**
 * Register a new contract definition (like compiling a Solidity contract).
 */
export function registerContract(def: W4ContractDefinition): string {
  const contracts = loadContracts();
  const defHash = hashContractDefinition(def);
  
  // Check for duplicates
  const existing = contracts.find(c => hashContractDefinition(c) === defHash);
  if (!existing) {
    contracts.push(def);
    saveContracts(contracts);
  }
  
  console.log(`[Web4-L2] Contract registered: ${def.name} v${def.version} → ${defHash.slice(0, 18)}`);
  return defHash;
}

/**
 * Deploy a contract — creates an instance and anchors to L1 signature chain.
 */
export async function deployContract(
  defHash: string,
  deployer: string
): Promise<{ success: boolean; instance?: W4ContractInstance; error?: string }> {
  const contracts = loadContracts();
  const def = contracts.find(c => hashContractDefinition(c) === defHash);
  if (!def) return { success: false, error: "Contract definition not found" };

  const contractId = ethers.utils.id(`${defHash}:${deployer}:${Date.now()}`);
  
  // Initialize variables with defaults
  const variables: Record<string, string | number | boolean> = {};
  for (const [key, config] of Object.entries(def.variables)) {
    variables[key] = config.default;
  }

  // Anchor deployment to L1 signature chain
  const deployData = `web4-l2-deploy:${contractId}:${defHash}:${deployer}`;
  const deployHash = hashActivity(deployData);
  const l1Result = await storeHash(deployer, deployHash);
  
  if (!l1Result.success) {
    return { success: false, error: `L1 anchor failed: ${l1Result.error}` };
  }

  const instance: W4ContractInstance = {
    contractId,
    definitionHash: defHash,
    deployedAt: Date.now(),
    deploySignature: l1Result.signature,
    currentState: def.initialState,
    variables,
    stateHistory: [],
    l1Anchors: [{
      stateRoot: computeStateRoot({
        contractId,
        definitionHash: defHash,
        deployedAt: Date.now(),
        deploySignature: l1Result.signature,
        currentState: def.initialState,
        variables,
        stateHistory: [],
        l1Anchors: [],
        status: "active",
      }),
      blockRange: [0, 0],
      l1Signature: l1Result.signature,
      l1SigHash: l1Result.sigHash,
      anchoredAt: Date.now(),
    }],
    status: "active",
  };

  const instances = loadInstances();
  instances.push(instance);
  saveInstances(instances);

  console.log(`[Web4-L2] Contract deployed: ${def.name} → ${contractId.slice(0, 18)} (anchored to L1)`);
  return { success: true, instance };
}

/**
 * Execute a state transition on a deployed contract.
 */
export async function executeTransition(
  contractId: string,
  transitionAction: string,
  executor: string,
  newVariables?: Record<string, string | number | boolean>
): Promise<{ success: boolean; stateChange?: W4StateChange; error?: string }> {
  const instances = loadInstances();
  const idx = instances.findIndex(i => i.contractId === contractId);
  if (idx === -1) return { success: false, error: "Contract instance not found" };

  const instance = instances[idx];
  if (instance.status !== "active") return { success: false, error: `Contract is ${instance.status}` };

  // Find matching transition
  const contracts = loadContracts();
  const def = contracts.find(c => hashContractDefinition(c) === instance.definitionHash);
  if (!def) return { success: false, error: "Contract definition lost" };

  const transition = def.transitions.find(
    t => t.from === instance.currentState && t.action === transitionAction
  );
  if (!transition) return { success: false, error: `No transition '${transitionAction}' from state '${instance.currentState}'` };

  // Validate conditions
  for (const cond of transition.conditions) {
    const val = instance.variables[cond.field];
    if (!evaluateCondition(val, cond.operator, cond.value)) {
      return { success: false, error: `Condition failed: ${cond.field} ${cond.operator} ${cond.value}` };
    }
  }

  // Build state change
  const prevHash = instance.stateHistory.length > 0
    ? instance.stateHistory[instance.stateHistory.length - 1].hash
    : ethers.utils.id(`genesis:${contractId}`);

  const updatedVars = { ...instance.variables, ...(newVariables || {}) };

  const changeData: Omit<W4StateChange, "hash" | "signature"> = {
    index: instance.stateHistory.length,
    prevHash,
    fromState: instance.currentState,
    toState: transition.to,
    transitionAction,
    variables: updatedVars,
    timestamp: Date.now(),
  };

  const changeHash = hashStateChange(changeData);

  // Sign state change to L1
  const l1Result = await storeHash(executor, changeHash);
  if (!l1Result.success) {
    return { success: false, error: `L1 signature failed: ${l1Result.error}` };
  }

  const stateChange: W4StateChange = {
    ...changeData,
    hash: changeHash,
    signature: l1Result.signature,
  };

  // Update instance
  instance.currentState = transition.to;
  instance.variables = updatedVars;
  instance.stateHistory.push(stateChange);

  // Auto-anchor state root every 10 transitions
  if (instance.stateHistory.length % 10 === 0) {
    const stateRoot = computeStateRoot(instance);
    const anchorResult = await storeHash(executor, stateRoot);
    if (anchorResult.success) {
      instance.l1Anchors.push({
        stateRoot,
        blockRange: [instance.stateHistory.length - 10, instance.stateHistory.length - 1],
        l1Signature: anchorResult.signature,
        l1SigHash: anchorResult.sigHash,
        anchoredAt: Date.now(),
      });
    }
  }

  saveInstances(instances);
  console.log(`[Web4-L2] State: ${changeData.fromState} → ${changeData.toState} (${transitionAction})`);
  return { success: true, stateChange };
}

/**
 * Verify the integrity of a contract's state chain.
 */
export function verifyContractIntegrity(contractId: string): {
  valid: boolean;
  totalChanges: number;
  anchors: number;
  brokenAt?: number;
} {
  const instances = loadInstances();
  const instance = instances.find(i => i.contractId === contractId);
  if (!instance) return { valid: false, totalChanges: 0, anchors: 0 };

  let prevHash = ethers.utils.id(`genesis:${contractId}`);
  for (let i = 0; i < instance.stateHistory.length; i++) {
    const change = instance.stateHistory[i];
    if (change.prevHash !== prevHash) {
      return { valid: false, totalChanges: instance.stateHistory.length, anchors: instance.l1Anchors.length, brokenAt: i };
    }
    const expectedHash = hashStateChange({
      index: change.index,
      prevHash: change.prevHash,
      fromState: change.fromState,
      toState: change.toState,
      transitionAction: change.transitionAction,
      variables: change.variables,
      timestamp: change.timestamp,
    });
    if (change.hash !== expectedHash) {
      return { valid: false, totalChanges: instance.stateHistory.length, anchors: instance.l1Anchors.length, brokenAt: i };
    }
    prevHash = change.hash;
  }

  return { valid: true, totalChanges: instance.stateHistory.length, anchors: instance.l1Anchors.length };
}

/**
 * Get all deployed contract instances.
 */
export function getDeployedContracts(): W4ContractInstance[] {
  return loadInstances();
}

/**
 * Get all registered contract definitions.
 */
export function getRegisteredContracts(): W4ContractDefinition[] {
  return loadContracts();
}

/**
 * Get a specific contract instance.
 */
export function getContractInstance(contractId: string): W4ContractInstance | null {
  return loadInstances().find(i => i.contractId === contractId) || null;
}

/**
 * Get definition for an instance.
 */
export function getDefinitionForInstance(instance: W4ContractInstance): W4ContractDefinition | null {
  return loadContracts().find(c => hashContractDefinition(c) === instance.definitionHash) || null;
}

// ── Built-in Contract Templates ──

export const TEMPLATES: Record<string, W4ContractDefinition> = {
  verification: {
    name: "Identity Verification",
    version: "1.0",
    description: "Verifies an identity through multi-step signature chain proof. Each verification step is signed and linked.",
    author: SYSTEM_SIGNER,
    states: ["pending", "step1_complete", "step2_complete", "verified", "rejected"],
    initialState: "pending",
    transitions: [
      { from: "pending", to: "step1_complete", conditions: [{ field: "ednaScore", operator: "gte", value: 0.7 }], action: "submit_edna" },
      { from: "step1_complete", to: "step2_complete", conditions: [{ field: "presenceBlocks", operator: "gte", value: 10 }], action: "submit_presence" },
      { from: "step2_complete", to: "verified", conditions: [{ field: "waldoCertainty", operator: "gte", value: 0.95 }], action: "finalize" },
      { from: "pending", to: "rejected", conditions: [], action: "reject" },
      { from: "step1_complete", to: "rejected", conditions: [], action: "reject" },
    ],
    variables: {
      ednaScore: { type: "number", default: 0 },
      presenceBlocks: { type: "number", default: 0 },
      waldoCertainty: { type: "number", default: 0 },
      identityHash: { type: "string", default: "" },
    },
  },
  escrow: {
    name: "Signature Escrow",
    version: "1.0",
    description: "Two-party escrow using signature proofs. Both parties must sign to release. No gas, no intermediary.",
    author: SYSTEM_SIGNER,
    states: ["created", "funded", "approved", "released", "disputed", "resolved"],
    initialState: "created",
    transitions: [
      { from: "created", to: "funded", conditions: [{ field: "amount", operator: "gt", value: 0 }], action: "fund" },
      { from: "funded", to: "approved", conditions: [{ field: "buyerApproved", operator: "eq", value: true }], action: "approve" },
      { from: "approved", to: "released", conditions: [{ field: "sellerConfirmed", operator: "eq", value: true }], action: "release" },
      { from: "funded", to: "disputed", conditions: [], action: "dispute" },
      { from: "disputed", to: "resolved", conditions: [{ field: "resolution", operator: "exists", value: true }], action: "resolve" },
    ],
    variables: {
      amount: { type: "number", default: 0 },
      buyerApproved: { type: "boolean", default: false },
      sellerConfirmed: { type: "boolean", default: false },
      resolution: { type: "string", default: "" },
      buyer: { type: "address", default: "" },
      seller: { type: "address", default: "" },
    },
  },
  supplyChain: {
    name: "Supply Chain Proof",
    version: "1.0",
    description: "Track product origin through linked signatures. Each station adds a cryptographic proof to the chain.",
    author: SYSTEM_SIGNER,
    states: ["origin", "in_transit", "checkpoint", "customs", "delivered", "verified_authentic"],
    initialState: "origin",
    transitions: [
      { from: "origin", to: "in_transit", conditions: [{ field: "originHash", operator: "exists", value: true }], action: "ship" },
      { from: "in_transit", to: "checkpoint", conditions: [{ field: "checkpointCount", operator: "gte", value: 1 }], action: "checkpoint" },
      { from: "checkpoint", to: "in_transit", conditions: [], action: "continue" },
      { from: "checkpoint", to: "customs", conditions: [], action: "enter_customs" },
      { from: "in_transit", to: "customs", conditions: [], action: "enter_customs" },
      { from: "customs", to: "delivered", conditions: [{ field: "customsCleared", operator: "eq", value: true }], action: "deliver" },
      { from: "delivered", to: "verified_authentic", conditions: [{ field: "chainValid", operator: "eq", value: true }], action: "verify" },
    ],
    variables: {
      originHash: { type: "string", default: "" },
      checkpointCount: { type: "number", default: 0 },
      customsCleared: { type: "boolean", default: false },
      chainValid: { type: "boolean", default: false },
      productId: { type: "string", default: "" },
    },
  },
};

// ── Helpers ──

function evaluateCondition(
  value: string | number | boolean | undefined,
  operator: W4Condition["operator"],
  expected: string | number | boolean
): boolean {
  if (value === undefined) return operator === "exists" ? !expected : false;
  switch (operator) {
    case "eq": return value === expected;
    case "neq": return value !== expected;
    case "gt": return Number(value) > Number(expected);
    case "lt": return Number(value) < Number(expected);
    case "gte": return Number(value) >= Number(expected);
    case "lte": return Number(value) <= Number(expected);
    case "contains": return String(value).includes(String(expected));
    case "exists": return value !== "" && value !== 0 && value !== false;
    default: return false;
  }
}
