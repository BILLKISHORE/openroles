{
  "brand": "{{SHORT_NAME}} Careers Assistant",
  "networks": [
    {
      "name": "{{NETWORK}}",
      "front_man": "{{FRONT_AGENT}}",
      "hocon": "./{{NETWORK}}.network.json",
      "description": "Ask about open roles at {{SHORT_NAME}}, check how well one fits you, and start an application.",
      "tags": ["agentified-website", "careers", "openroles"],
      "sample_queries": "{{SAMPLE_QUERIES}}"
    }
  ],
  "llm_router": "{{LLM_ROUTER}}",
  "allowed_peers": [],
  "peer_policy": {
    "mode": "closed",
    "deny_origins": [],
    "note": "Local agents and page-local actions only. This site calls no other site."
  },
  "agent_mcp": {
    "protocol": "nsdeploy-agent-mcp/v1",
    "network": "{{NETWORK}}",
    "front_man": "{{FRONT_AGENT}}",
    "available": false,
    "reason": "The agent network is a static bundle; it publishes no MCP facade."
  },
  "theme": {
    "primary": "{{ACCENT}}"
  },
  "linking": {
    "protocol": "nsdeploy-link/v1",
    "exports": [
      {
        "network": "{{NETWORK}}",
        "front_man": "{{FRONT_AGENT}}",
        "aliases": ["{{NETWORK}}", "{{FRONT_AGENT}}"],
        "url": "{{NETWORK}}"
      }
    ],
    "imports": [],
    "link_updates": {
      "mode": "browser-local"
    }
  },
  "deployment": {
    "mode": "static",
    "self_contained_runtime": true,
    "browser_mock": false,
    "direct_byok": true,
    "direct_mcp_requires_cors": true,
    "public_mcp_facade": false
  },
  "actions": {
    "version": 1,
    "module": "./agent/site-actions.js",
    "bridge": "./bridge/action-bridge.html",
    "agentTools": [
      "get_company_facts",
      "search_roles",
      "get_role",
      "check_fit",
      "start_application",
      "apply_from_partner"
    ]
  }
}
