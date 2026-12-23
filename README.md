# 🏀 HoopSlot | V134

**Team management. Basketball training. AI-powered skill development.**

HoopSlot is a mobile-first Progressive Web App (PWA) developed for ART Giants Düsseldorf U10-3, connecting players, parents, coaches and administrators in one digital platform.

🌐 **Live App:** [art-giants-training.de](https://art-giants-training.de)

## Core Features

### Training Management
- Weekly training schedule and holiday calendar
- Training registration and cancellation
- Coach confirmation and schedule editing
- Automatic attendance registration
- Interactive basketball animations
- Dynamic coach dialogues during training breaks

### Games & Team Statistics
- Upcoming matches, results and league standings
- Match participation and attendance tracking
- Individual player statistics
- Team fund management
- Match-day contribution lists

### HoopSlot Academy (Beta)
- Interactive daily basketball challenges
- Real-time AI body pose and basketball recognition
- Dribbling, shooting, footwork and coordination exercises
- Progress tracking, daily challenges and XP rewards
- Full-screen camera with interactive training feedback

### Shooting Lab (Beta)
- Live shooting session timer
- Detected shot attempts, makes and misses
- Shooting percentage and unresolved results
- Experimental automatic hoop detection with manual calibration fallback

Academy and Shooting Lab are currently available only to authorized test accounts. Real-world recognition accuracy is still being evaluated.

## User Roles & Permissions

| Role | Access |
| --- | --- |
| Parent / Player | Training, games and personal information |
| Trainer | Training management and attendance confirmation |
| Admin | Account management, roles and permissions |
| Test Access | Early access to experimental features |

Test access and team treasury permissions can be assigned independently by an administrator without changing the account's original role.

## Technology Stack

- **Frontend:** HTML, CSS and JavaScript
- **Hosting:** GitHub Pages
- **Backend:** Supabase (PostgreSQL, Auth, Realtime and RLS)
- **PWA:** Service Worker and Web App Manifest
- **Computer Vision:** Google MediaPipe and ONNX Runtime Web
- **AI Processing:** On-device inference

## Privacy & Performance

- Role-based access control and database security policies
- Optimized avatar compression, caching and synchronization
- Incremental attendance updates to minimize server traffic
- Camera access only during active training sessions
- AI training footage is processed locally and is not uploaded or stored by HoopSlot
- No paid AI API token required for Academy or Shooting Lab

## Installation & Deployment

HoopSlot runs directly in a modern web browser and can be installed on supported mobile devices as a PWA.

The application is hosted on GitHub Pages and connected to Supabase through `config.js`. Only public client credentials should be used in frontend configuration. Never expose a Supabase service-role key.

Deploy application updates together with the corresponding service worker and required assets. Apply database migrations only when specified in the release instructions.

## Version History

| Version | Highlights |
| --- | --- |
| V129 | Server traffic optimization and attendance synchronization |
| V130 | Improved standings and theme colors |
| V131 | Dynamic training-break coach dialogues |
| V132 | Academy Beta and test account permissions |
| V133 | Unified permission controls and Training/Academy navigation |
| V134 | Full-screen AI camera and Shooting Lab Beta |

## Project Status

**Current release: V134**

HoopSlot is under active development. Experimental features are introduced through test accounts before wider release.

Built for the love of basketball. 🏀
