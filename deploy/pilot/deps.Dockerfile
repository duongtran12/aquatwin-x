FROM aquatwin-ltown-runtime:f75a68fa9e1041bbf0a5e91ac99560a55fe32f82
USER root
RUN python -m pip install --no-cache-dir --only-binary=:all: 'reportlab>=4.2,<5' 'qrcode>=8,<9' 'openpyxl>=3.1,<4' 'pywebpush>=2,<3'
USER 10001:10001
