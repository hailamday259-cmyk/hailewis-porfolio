# Bật Lưu & xuất bản

Dịch vụ chỉ cho tài khoản hailamday259-cmyk xuất bản nội dung vào nhánh gh-pages của repo hailamday259-cmyk/hailewis-porfolio.

## 1. Triển khai Cloudflare Worker

Worker hiện dùng https://hailewis-porfolio.hailamday259.workers.dev.

Repo có wrangler.jsonc ở thư mục gốc để chạy publisher/worker.mjs cùng tài nguyên website. Trong Cloudflare → hailewis-porfolio → Settings → Builds, dùng nhánh main, thư mục gốc của repo, bỏ trống Build command và đặt Deploy command thành npx wrangler deploy. Sau đó chạy lại deployment mới nhất.

Sau khi triển khai đúng mã, /auth/start báo cần cấu hình GitHub App khi chưa đặt khóa. Đường dẫn này cần được Worker xử lý. Trang chủ tiếp tục phục vụ portfolio.

## 2. Tạo GitHub App

Mở https://github.com/settings/apps/new bằng tài khoản hailamday259-cmyk.

- Tên app duy nhất, ví dụ Hailewis Portfolio Publisher.
- Homepage URL dùng https://hailamday259-cmyk.github.io/hailewis-porfolio/
- Callback URL dùng https://hailewis-porfolio.hailamday259.workers.dev/auth/callback.
- Bỏ chọn Active trong Webhook.
- Repository permissions gồm Contents — Read and write và Pages — Read-only. Metadata được cấp tự động.
- Chỉ cho phép cài app trên tài khoản của bạn.

Tạo app rồi chọn Install App. Cài cho repo hailewis-porfolio. Lấy Client ID trong trang app và tạo Client secret.

## 3. Đặt biến của Worker

Trong Settings → Variables and Secrets của Worker, thêm biến văn bản GITHUB_CLIENT_ID theo Client ID của GitHub App và EDITOR_ORIGIN với giá trị https://hailamday259-cmyk.github.io.

Thêm hai biến loại Secret là GITHUB_CLIENT_SECRET và SESSION_KEY.

GITHUB_CLIENT_SECRET là Client secret vừa tạo. SESSION_KEY là chuỗi base64 từ 32 byte ngẫu nhiên, có thể tạo trên máy bằng lệnh openssl rand -base64 32.

Lưu biến và Deploy. Các giá trị Secret được nhập trực tiếp vào Cloudflare.

## 4. Kết nối editor

publisher-config.js đã dùng https://hailewis-porfolio.hailamday259.workers.dev.

Mở https://hailamday259-cmyk.github.io/hailewis-porfolio/editor.html, nhập mã mở khóa, chọn Đăng nhập GitHub và cấp quyền cho app. Sau khi kết nối, dùng Lưu & xuất bản. Theo dõi trạng thái commit và triển khai. Lưu thay đổi tiếp tục lưu bản nháp trên trình duyệt.

## Vận hành

Phiên đăng nhập có hiệu lực một giờ và được giữ trong bộ nhớ tab. Ngắt kết nối hoặc tải lại editor yêu cầu đăng nhập lại. Khi gặp xung đột phiên bản, xuất ZIP để giữ bản nháp và tải lại editor để đối chiếu trước khi xuất bản.

Hệ thống chỉ thay content.js, portfolio-additions.json và hailewis-portfolio.zip. Mỗi lần xuất bản tạo một commit nguyên tử trên gh-pages, giữ lịch sử để phục hồi. main lưu phiên bản mã nguồn ứng dụng. Khi sửa mã ứng dụng trên main, hợp nhất các thay đổi nội dung mới nhất từ gh-pages trước khi phát hành tiếp.

Triển khai GitHub Pages cần thời gian sau khi commit. Khi dịch vụ hoặc GitHub báo lỗi, bản nháp vẫn có thể xuất ZIP. Nếu yêu cầu bị ngắt giữa chừng, thử lại cùng nội dung sẽ dùng cùng mã yêu cầu và nhận lại commit đã hoàn tất nếu có.
