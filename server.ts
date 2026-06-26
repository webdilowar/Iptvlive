import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

interface IPTVChannel {
  id: string;
  name: string;
  logo: string;
  group: string;
  url: string;
}

// Simple and robust M3U Parser
function parseM3U(m3uContent: string): IPTVChannel[] {
  const lines = m3uContent.split(/\r?\n/);
  const channels: IPTVChannel[] = [];
  let currentChannel: Partial<IPTVChannel> | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line.startsWith("#EXTINF:")) {
      currentChannel = {};
      
      // Extract tvg-id
      const idMatch = line.match(/tvg-id="([^"]+)"/) || line.match(/tvg-id='([^']+)'/);
      currentChannel.id = idMatch ? idMatch[1] : "";

      // Extract tvg-logo
      const logoMatch = line.match(/tvg-logo="([^"]+)"/) || line.match(/tvg-logo='([^']+)'/);
      currentChannel.logo = logoMatch ? logoMatch[1] : "";

      // Extract group-title
      const groupMatch = line.match(/group-title="([^"]+)"/) || line.match(/group-title='([^']+)'/);
      currentChannel.group = groupMatch ? groupMatch[1] : "General";

      // Extract tvg-name
      const nameMatch = line.match(/tvg-name="([^"]+)"/) || line.match(/tvg-name='([^']+)'/);
      let name = nameMatch ? nameMatch[1] : "";

      // Fallback: extract name from the text after the last comma
      if (!name) {
        const commaIndex = line.lastIndexOf(",");
        if (commaIndex !== -1) {
          name = line.substring(commaIndex + 1).trim();
        }
      }
      
      currentChannel.name = name || "Unnamed Channel";
    } else if (line.startsWith("#")) {
      // Ignore other EXTM3U tags or line level headers
    } else {
      // This is the stream URL
      if (currentChannel) {
        currentChannel.url = line;
        if (!currentChannel.id) {
          // Generate an id if missing
          currentChannel.id = `${currentChannel.name.replace(/\s+/g, "-").toLowerCase()}-${channels.length}`;
        }
        channels.push(currentChannel as IPTVChannel);
        currentChannel = null;
      }
    }
  }

  return channels;
}

// Resolves files from a GitHub repository path
async function resolveGitHubRepoM3U(owner: string, repo: string): Promise<string> {
  // Try Github Contents API first
  try {
    const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents`, {
      headers: {
        "User-Agent": "IPTV-Player-App",
      },
    });

    if (response.ok) {
      const files = (await response.json()) as any[];
      const m3uFile = files.find(
        (f) => f.name.endsWith(".m3u") || f.name.endsWith(".m3u8")
      );
      if (m3uFile) {
        return m3uFile.download_url;
      }
    }
  } catch (error) {
    console.error("Error fetching GitHub Contents API:", error);
  }

  // Fallback 1: Try scraping/fetching the repo page and regex-matching files
  try {
    const response = await fetch(`https://github.com/${owner}/${repo}`);
    if (response.ok) {
      const html = await response.text();
      // Regex for finding m3u file names in the html (e.g. "FIFA_LiveTV.m3u")
      const m3uMatches = html.match(/\/blob\/[^\s"]+\.m3u8?/g);
      if (m3uMatches && m3uMatches.length > 0) {
        // Clean up the match (e.g. /HasanC14/FIFA-LiveTV/blob/main/FIFA_LiveTV.m3u)
        const pathMatch = m3uMatches[0].replace("/blob/", "/");
        return `https://raw.githubusercontent.com/${owner}${pathMatch}`;
      }
    }
  } catch (error) {
    console.error("Error scraping GitHub Repo:", error);
  }

  // Fallback 2: Common direct paths
  const commonFiles = ["FIFA_LiveTV.m3u", "FIFA-LiveTV.m3u", "playlist.m3u", "live.m3u", "channels.m3u"];
  const branches = ["main", "master"];

  for (const branch of branches) {
    for (const file of commonFiles) {
      const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${file}`;
      try {
        const check = await fetch(url, { method: "HEAD" });
        if (check.ok) {
          return url;
        }
      } catch (e) {
        // ignore
      }
    }
  }

  throw new Error("Could not find any M3U or M3U8 files in the specified GitHub repository.");
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Parse JSON bodies
  app.use(express.json());

  // API endpoint to proxy and parse M3U files
  app.get("/api/playlist", async (req, res) => {
    let playlistUrl = req.query.url as string;

    if (!playlistUrl) {
      return res.status(400).json({ error: "Missing 'url' query parameter" });
    }

    try {
      // Normalize URL
      playlistUrl = playlistUrl.trim();

      // Check if it's a GitHub repository URL instead of a direct file
      // e.g. https://github.com/HasanC14/FIFA-LiveTV
      const githubRepoRegex = /github\.com\/([^\/]+)\/([^\/?#]+)/;
      const match = playlistUrl.match(githubRepoRegex);

      if (match && !playlistUrl.includes("/raw/") && !playlistUrl.endsWith(".m3u") && !playlistUrl.endsWith(".m3u8")) {
        const owner = match[1];
        // strip trailing query params/hashes if any
        const repo = match[2].split("?")[0].split("#")[0];
        
        console.log(`Resolving GitHub Repository: ${owner}/${repo}`);
        playlistUrl = await resolveGitHubRepoM3U(owner, repo);
        console.log(`Resolved raw M3U URL: ${playlistUrl}`);
      }

      console.log(`Fetching playlist from: ${playlistUrl}`);
      const response = await fetch(playlistUrl);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch playlist (Status ${response.status})`);
      }

      const content = await response.text();
      if (!content.includes("#EXTM3U")) {
        throw new Error("The retrieved file does not appear to be a valid M3U playlist (missing #EXTM3U header)");
      }

      const channels = parseM3U(content);
      return res.json({
        success: true,
        resolvedUrl: playlistUrl,
        totalChannels: channels.length,
        channels: channels,
      });
    } catch (error: any) {
      console.error("Failed to parse playlist:", error.message);
      return res.status(500).json({
        success: false,
        error: error.message || "An unexpected error occurred while parsing the playlist.",
      });
    }
  });

  // Simple channel availability/status checker proxy
  app.get("/api/check-channel", async (req, res) => {
    const streamUrl = req.query.url as string;
    if (!streamUrl) {
      return res.status(400).json({ error: "Missing 'url' query parameter" });
    }

    try {
      const response = await fetch(streamUrl, { method: "HEAD" });
      return res.json({
        success: true,
        status: response.status,
        online: response.ok,
      });
    } catch (error: any) {
      return res.json({
        success: true,
        status: 500,
        online: false,
        error: error.message,
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
