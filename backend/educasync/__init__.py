import pymysql

# Django 5.1+ checks for mysqlclient >= 2.2.1 when using the MySQL backend.
pymysql.version_info = (2, 2, 1, "final", 0)
pymysql.install_as_MySQLdb()
