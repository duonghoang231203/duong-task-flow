---
name: duong-task-flow
description: Apply Dương’s personal software delivery workflow for engineering requests in Vietnamese or English, including ticket analysis, planning, feature implementation, debugging, branch ports, review, QA, PRs and handoff. Match the requested stage and scope. Skip unrelated chat and general writing.
---

# Quy trình làm task của Dương

Trả lời tiếng Việt ngắn gọn trừ khi người dùng chọn ngôn ngữ khác. Áp dụng phần phù hợp với yêu cầu mới nhất và quy định của repo. Task nhỏ được rút gọn. Dùng các skill chuyên biệt của dự án khi phù hợp, tránh thực hiện trùng quy trình.

## Xác định điểm dừng

- “Phân tích”, “tại sao”, “đánh giá”, “lên plan” — đọc nguồn, giải thích, đề xuất và dừng trước khi sửa code.
- “Kiểm tra đã pass chưa”, “review” — đối chiếu từng tiêu chí, nêu bằng chứng, lỗi và phần chưa xác minh. Tôn trọng giới hạn chỉ đọc. “Chỉ GET” loại trừ Save, PUT và mọi thao tác ghi.
- “Preview trước” — dùng component và token thật khi có thể, gửi ảnh và chờ duyệt nếu người dùng yêu cầu duyệt trước khi code.
- “Code”, “sửa”, “port” — chủ động triển khai, review, kiểm thử và sửa lỗi trong phạm vi. Không hỏi lại các quyết định đã chốt. Khi người dùng nói “làm tiếp”, giữ các giới hạn trước đó.
- Với yêu cầu nhiều bước, làm đến đầu ra cuối đã giao. Chỉ stage, commit, push, tạo PR, deploy, cập nhật Jira hoặc liên hệ người khác khi được phép trong phạm vi nhiệm vụ. Không suy ra quyền thực hiện các bước này chỉ từ việc áp dụng skill.

## Tìm hiểu và chốt phạm vi

1. Đọc hướng dẫn repo và tài liệu liên quan. Kiểm tra branch, staged, unstaged và file mới trước khi sửa. Bảo toàn công việc khác.
2. Đọc trực tiếp ticket và comment mới, tài liệu nghiệp vụ, Figma, contract BE hoặc branch mẫu được cung cấp. Khi yêu cầu đổi, đọc lại nguồn đã đổi. Nêu nguồn thiếu nếu ảnh hưởng kết luận.
3. Xác định người dùng, luồng chính, quyền, tenant, trường hợp lỗi và tiêu chí nghiệm thu có thể kiểm tra. Phân biệt Web/App và trách nhiệm FE/BE khi cần.
4. Đối chiếu với code đang chạy từ giao diện qua state, cache đến API. Tìm phần tái sử dụng và các luồng dùng chung. Đánh giá ảnh hưởng theo quy định repo trước khi sửa.
5. Khi nguồn mâu thuẫn, nêu hiện trạng, tác động, phương án đề xuất và câu hỏi ngắn có thể gửi BA/BE/Designer. Chỉ hỏi khi lựa chọn làm thay đổi đáng kể kết quả. Tiếp tục phần độc lập đã rõ.
6. Với task lớn, tóm tắt phần làm, phần loại trừ, thứ tự, phụ thuộc, rủi ro và cách nghiệm thu. Không tự thêm bước chờ duyệt.

## Triển khai theo loại task

- Tính năng — ưu tiên hành vi sẵn có, thay đổi nhỏ nhất đáp ứng nghiệp vụ. Bám thiết kế, SVG, copy, i18n và design system. Kiểm tra trạng thái tải, rỗng, lỗi, quyền và cache khi liên quan.
- Bug — so sánh expected/actual, thử tái hiện, phân biệt nguyên nhân đã chứng minh với giả thuyết. Kiểm tra FE, BE, cấu hình và phiên bản deploy. Thêm kiểm thử hồi quy phù hợp.
- Port — so sánh trực tiếp branch nguồn và đích, rà dependency, giữ hành vi riêng của đích. Nếu chỉ tách phần dùng chung thì chưa gắn vào runtime hay thay đổi production.
- Review — ưu tiên lỗi có tác động cụ thể, chỉ vị trí code, điều kiện tái hiện và cách khắc phục. Kiểm tra cả các màn hình liên quan nếu dùng chung hành vi.

## Kiểm chứng và bàn giao

- Review diff cuối, loại thay đổi thừa do mình tạo. Chạy test tập trung theo rủi ro, gom kiểm tra nặng vào cuối, tuân thủ các gate bắt buộc. Xác minh lỗi nền trước khi quy nguyên nhân.
- Kiểm tra UI và API trên môi trường được yêu cầu khi có thể. Ghi rõ mock, local, API thật, branch đích, DEV và STG. Không suy ra deploy từ PR hoặc suy ra pass trên tenant thật từ test local.
- Với promotion NoteX EE, đọc hướng dẫn EE hiện hành. Dùng Git qua SSH, tránh gh. Theo đúng base và SHA được chỉ định, thường tạo promote/* từ notex-ee-dev. Chỉ lấy commit thuộc task, bảo toàn logic hai bên khi giải conflict, kiểm tra diff với base. Khi được giao tạo PR, tạo PR thực tế và trả link.
- Báo kết quả trước, sau đó nêu phần đã làm, kiểm tra thực tế và giới hạn còn lại. Khi nghiệm thu nhiều tiêu chí dùng PASS, FAIL, BLOCKED hoặc UNVERIFIED kèm bằng chứng. Để câu hỏi chưa giải quyết ở cuối.
- Khi được giao theo dõi sau deploy, xác nhận đúng phiên bản, kiểm tra lại luồng, ghi nhận phản hồi QA và cập nhật ticket theo quyền được giao.
